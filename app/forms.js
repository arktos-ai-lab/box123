// The practice forms of this site. The key is the one of the walks (ola-capture/form.mjs): a bare year is the IH return of that year.
// calc: 'ih' the calculation of the income tax return, 'va' the same plus the wage tax the form estimates itself,
//       'verzamelinkomen' only the collective income (all the practice form shows), null: fill in and check, no calculation yet.
//       A form gets a calculation once test/forms_calc.mjs <form> agrees with the practice form on (nearly) all walks. On 2026-12-24:
//       CA2025 'ih' 163 of 201 (calc on, round 2), MIG2025 'verzamelinkomen' 357 of 449 (calc on; 359 within 2 euro). VA (amount to pay, same to the euro): VA2025NL 131 of 160,
//       VA2026NL 129 of 153, VA2027NL 125 of 157 (calc on); VA2025BTL 125 of 150, VA2026BTL 120 of 152, VA2027BTL 162 of 189
//       (calc on since 2026-12-25, with the non-resident rules of the CA work). VA forms use the laws of 2025 with the amounts of their year (laws).
// try: the calculation test/forms_calc.mjs checks while calc is still null.
// title: the name of the form as its own pages give it (nav: the first line of the menu).
export const FORMS = {
  2025: { kind: 'IH', year: 2025, calc: 'ih', title: 'Aangifte inkomstenbelasting 2025' },
  CA2025: { kind: 'CA', year: 2025, calc: 'ih', title: 'Aangifte inkomstenbelasting 2025 buitenlandse belastingplicht' },
  MIG2025: { kind: 'MIG', year: 2025, calc: 'verzamelinkomen', title: 'Aangifte inkomstenbelasting 2025 bij emigratie of immigratie' },
  VA2025NL: { kind: 'VA', year: 2025, variant: 'NL', calc: 'va', title: 'Aanvragen of wijzigen voorlopige aanslag 2025' },
  VA2025BTL: { kind: 'VA', year: 2025, variant: 'BTL', calc: 'va', title: 'Aanvragen of wijzigen voorlopige aanslag 2025' },
  VA2026NL: { kind: 'VA', year: 2026, variant: 'NL', calc: 'va', title: 'Aanvragen of wijzigen voorlopige aanslag 2026' },
  VA2026BTL: { kind: 'VA', year: 2026, variant: 'BTL', calc: 'va', title: 'Aanvragen of wijzigen voorlopige aanslag 2026' },
  VA2027NL: { kind: 'VA', year: 2027, variant: 'NL', calc: 'va', title: 'Aanvragen of wijzigen voorlopige aanslag 2027' },
  VA2027BTL: { kind: 'VA', year: 2027, variant: 'BTL', calc: 'va', title: 'Aanvragen of wijzigen voorlopige aanslag 2027' },
};
// the pdf of a provisional assessment has another title than its screens (ola-capture/explore/VA2025NL/pdf/)
for (const f of Object.values(FORMS)) if (f.kind === 'VA') f.printTitle = `Verzoek of wijziging voorlopige aanslag ${f.year}`;
// the laws a provisional assessment is worked out with: those of 2025 with the amounts of its year (build/va_laws.mjs)
// VA2026 BTL still uses the public transport table of 2025, VA2026 NL that of 2026 (build/va_laws.mjs)
for (const f of Object.values(FORMS)) if (f.kind === 'VA') f.laws = `laws.va${f.year}${f.year === 2026 && f.variant === 'BTL' ? 'btl' : ''}.json`;
// the form asked for in the address (?form=VA2026NL), else the IH return
export function chosenForm(search) { const f = new URLSearchParams(search).get('form'); return f && FORMS[f] ? f : '2025'; }
