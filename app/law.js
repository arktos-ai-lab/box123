// Where the form seems to deviate from the law (user 2026-12-31): we follow the form, and behind the field that triggers it we put a
// warning triangle with a note. Each rule: the forms it applies to, the field key (end of the spec key), when it applies (from the answers),
// what the form does and what the law says, in Dutch (English in i18n/ui.en.json), the article, and the recorded walk that shows it.
// The walks named here are the evidence (screenshots of the practice form); the report for the Belastingdienst (2026-12-31) is kept outside the repo. README "Where the form and the law differ".
const n = (v) => +String(v ?? '').replace(/\./g, '').replace(',', '.') || 0;   /* Dutch number text to a number */
const IH_M = ['2025', 'MIG2025'], ALL = null, VA = ['VA2025NL', 'VA2025BTL', 'VA2026NL', 'VA2026BTL', 'VA2027NL', 'VA2027BTL'];
export const LAW = [
  { id: 'box2-foreign-tax', forms: IH_M, key: /_bnblabbuitbel$/, when: (v, id, val) => n(v) > n(val(id.replace(/bnblabbuitbel$/, 'bnblabreg'))) * 0.15,
    form: 'Het formulier verrekent alle buitenlandse belasting die u hier invult, tot de belasting in box 2.',
    law: 'Volgens de wet telt de buitenlandse belasting op dividend mee tot ten hoogste 15% van dat dividend.',
    art: 'artikel 19, lid 3, met artikel 15, lid 3, Besluit voorkoming dubbele belasting 2001', walks: ['LF_ab_foreign_cap', 'LF_b2_cap_a'] },
  { id: 'kv2001-nee', forms: IH_M, key: /_bnblkapvwrd2001extra[12]$/, when: (v) => v === 'Nee',
    form: "Bij 'Nee' rekent het formulier met de uitkering alsof dat de waarde op 1 januari 2001 was, en belast het een deel daarvan in box 1.",
    law: 'Volgens de wet valt er dan niets in box 1, omdat de waarde op 1 januari 2001 niet boven de vrijstelling uitkwam.',
    art: 'artikel I, onderdelen AL en AM, Invoeringswet Wet inkomstenbelasting 2001', walks: ['LS_fl_e_x1_nee', 'LS_fl_e_x2_nee'] },
  { id: 'kia-2900', forms: ALL, key: /_wkiainvbedr$/, when: (v, id, val) => { let s = 0; for (let i = 1; i <= 30; i++) s += n(val(id.replace(/wkiapan\d+_/, `wkiapan${i}_`))); return s === 2900 || (!/wkiapan\d+_/.test(id) && n(v) === 2900); },
    form: 'Bij precies € 2.900 aan investeringen geeft het formulier kleinschaligheidsinvesteringsaftrek (28%).',
    law: 'Volgens de wet krijgt u deze aftrek pas als u in het jaar meer dan € 2.900 investeert.',
    art: 'artikel 3.41, lid 2, Wet inkomstenbelasting 2001', walks: ['LF_kia_2x1450', 'T_M_kia_2900'] },
  { id: 'c-box2-excessive-borrowing', forms: ['CA2025'], key: /_bnblabexclenschuldaang$/, when: (v) => n(v) > 500000,
    form: 'Het formulier stelt het fictieve reguliere voordeel uit bovenmatig lenen bij uw eigen vennootschap vrij in box 2, ook als u antwoordt dat de inkomsten volledig in Nederland belast zijn. Gewoon dividend belast het wel.',
    law: 'Volgens de wet hoort dit voordeel bij het inkomen uit aanmerkelijk belang in een Nederlandse vennootschap, waarover ook een buitenlandse belastingplichtige belasting betaalt in box 2.',
    art: 'artikelen 4.14a en 7.5 Wet inkomstenbelasting 2001', walks: ['LG_r94_a_ca_ab_ja_excl', 'LG_r94_a_ca_ab_nee_excl', 'LC_r5_s1'] },
  { id: 'c-actual-return', forms: ['CA2025'], key: /_owrverzoek$/, when: (v) => v === 'Ja',
    form: 'Het formulier telt voor de heffingskortingen het vaste (forfaitaire) rendement van box 3 mee in het wereldinkomen, ook als u om het werkelijke rendement vraagt.',
    law: 'Volgens de wet telt in het wereldinkomen dan het werkelijke rendement.',
    art: 'artikel 7.8, lid 7, Wet inkomstenbelasting 2001', walks: ['LG_r15_ca2025_09'] },
  { id: 'suriname-credit', forms: ['CA2025', 'VA2025BTL', 'VA2026BTL', 'VA2027BTL'], key: /_(pgaang|fip)woonland$/, when: (v) => v === 'SUR',
    form: 'Wie in Suriname woont, krijgt van het formulier het belastingdeel van de algemene heffingskorting, ook in de schatting van de loonheffing.',
    law: 'Voor België staat dat in het belastingverdrag. Voor Suriname vonden wij geen grondslag: een buitenlandse belastingplichtige die niet kwalificeert, krijgt volgens de wet alleen het premiedeel.',
    art: 'artikel 7.8 Wet inkomstenbelasting 2001 (vergelijk artikel 26, lid 2, verdrag Nederland-België)', walks: ['LC_r2_v1', 'LG_r52_2025btl_h_sunar'] },
  { id: 'mig-zw-twice', forms: ['MIG2025'], key: /_inkpensuitkzwwwtijdmig$/, when: (v) => n(v) > 0,
    form: "Het formulier telt het deel van deze Ziektewet-uitkering dat Nederland niet mag belasten twee keer mee in de 'Vrijstelling box 1'.",
    law: 'Volgens de wet wordt hetzelfde inkomen maar één keer vrijgesteld.',
    art: 'artikel 7.2 Wet inkomstenbelasting 2001 met het Besluit voorkoming dubbele belasting 2001', walks: ['LM_r1_p1', 'LG_r8_mig2025_07'] },
  { id: 'military-zvw', forms: ALL, key: /_aanvgegafwprmilitair$/, when: (v) => v === 'Ja',
    form: 'Het formulier rekent voor het hele jaar geen inkomensafhankelijke bijdrage Zvw, ook als u maar een deel van het jaar actief militair was.',
    law: 'Volgens de wet geldt dat alleen voor de periode waarin u actief militair was.',
    art: 'artikel 2, lid 2, Zorgverzekeringswet', walks: ['LS_r38_a2b_militair_deelv_ja'] },
];
// the general text under every rule
export const SEEMS = 'Op basis van onze automatische tests lijkt dit niet in lijn met de wet ({art}). Het formulier is leidend, en deze oefenaangifte volgt het formulier. Bespreek dit het beste met een belastingadviseur.';
export const lawRule = (form, key, id, val) => LAW.find((r) => (!r.forms || r.forms.includes(form)) && r.key.test(key) && val(id) != null && val(id) !== '' && r.when(val(id), id, val));
