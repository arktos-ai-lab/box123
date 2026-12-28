//! The runner of ../../regelrecht-pilot for the browser: one JSON job in, JSON out, through shared memory.
//! Job: {laws: [yaml], law, outputs, date, cases: [{id, bsn, people: [record per person]}], trace: id or null}
use regelrecht_engine::{LawExecutionService, Value};
use std::cell::RefCell;
use std::collections::BTreeMap;

#[derive(serde::Deserialize)]
struct Case {
    id: String,
    bsn: String,
    people: Vec<BTreeMap<String, serde_json::Value>>,
}
#[derive(serde::Deserialize)]
struct Job {
    laws: Vec<String>,
    law: String,
    outputs: Vec<String>,
    date: String,
    cases: Vec<Case>,
    #[serde(default)]
    trace: Option<String>,
}

thread_local! {
    static LOADED: RefCell<Option<LawExecutionService>> = const { RefCell::new(None) };
}

/// A job with laws reads them first; a job without laws uses the ones read before.
fn run(job: Job) -> Result<serde_json::Value, String> {
    if !job.laws.is_empty() {
        let service = read_laws(&job)?;
        LOADED.with(|l| *l.borrow_mut() = Some(service));
    }
    LOADED.with(|l| work(&job, l.borrow_mut().as_mut().ok_or("no laws read yet")?))
}

fn read_laws(job: &Job) -> Result<LawExecutionService, String> {
    let mut service = LawExecutionService::new();
    for yaml in &job.laws {
        let name = yaml.lines().find(|l| l.starts_with("$id")).unwrap_or("?").to_string();
        service.load_law(yaml).map_err(|e| format!("{name}: {e}"))?;
    }
    Ok(service)
}

fn work(job: &Job, service: &mut LawExecutionService) -> Result<serde_json::Value, String> {
    let outputs: Vec<&str> = job.outputs.iter().map(String::as_str).collect();
    let mut answer = serde_json::Map::new();
    for case in &job.cases {
        service.clear_data_sources();
        let rows: Vec<BTreeMap<String, Value>> = case
            .people
            .iter()
            .map(|p| p.iter().map(|(k, v)| (k.clone(), Value::from(v))).collect())
            .collect();
        service
            .register_dict_source("aangifte", "bsn", rows)
            .map_err(|e| e.to_string())?;
        let params = BTreeMap::from([("bsn".to_string(), Value::String(case.bsn.clone()))]);
        let traced = job.trace.as_deref() == Some(case.id.as_str());
        let result = if traced {
            service.evaluate_law_with_trace(&job.law, &outputs, params, &job.date)
        } else {
            service.evaluate_law(&job.law, &outputs, params, &job.date)
        };
        let value = match result {
            Ok(r) => {
                let out: BTreeMap<String, serde_json::Value> =
                    r.outputs.iter().map(|(k, v)| (k.clone(), serde_json::Value::from(v))).collect();
                let trace = r.trace.map(|t| t.render_box_drawing());
                serde_json::json!({"outputs": out, "trace": trace})
            }
            Err(e) => serde_json::json!({"error": e.to_string()}),
        };
        answer.insert(case.id.clone(), value);
    }
    Ok(serde_json::Value::Object(answer))
}

// Plain memory calls, so no binding tools are needed. Every reply starts with its length (4 bytes, little endian).
#[no_mangle]
pub extern "C" fn room(len: usize) -> *mut u8 {
    Box::leak(vec![0u8; len].into_boxed_slice()).as_mut_ptr()
}
/// # Safety
/// `ptr` and `len` must come from `room`.
#[no_mangle]
pub unsafe extern "C" fn calculate(ptr: *mut u8, len: usize) -> *mut u8 {
    let text = Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr, len));
    let answer = match serde_json::from_slice::<Job>(&text).map_err(|e| e.to_string()).and_then(run) {
        Ok(v) => v,
        Err(e) => serde_json::json!({ "failed": e }),
    };
    let body = answer.to_string().into_bytes();
    let mut out = (body.len() as u32).to_le_bytes().to_vec();
    out.extend(body);
    Box::leak(out.into_boxed_slice()).as_mut_ptr()
}
/// # Safety
/// `ptr` and `len` (4 + the length of the reply) must come from `calculate`.
#[no_mangle]
pub unsafe extern "C" fn done(ptr: *mut u8, len: usize) {
    drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr, len)));
}
