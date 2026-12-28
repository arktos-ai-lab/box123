// How often the calculation gave the practice form's own amount to the euro, per form: [same, walks, date of the count].
// From `node test/forms_calc.mjs <form> --list` and, for the IH return, `python calc/test_convert.py figures L all` (bottom line);
// LAUNCH_CHECK.md, calculation round 13. Update after each count: the result screen and the footer of the result quote these figures.
// MIG2025: the collective income, all that the practice form shows.
export const MATCH = {
  2025: [1035, 1059, '2026-12-27'],
  CA2025: [429, 516, '2026-12-28'],
  MIG2025: [581, 690, '2026-12-28'],
  VA2025NL: [358, 404, '2026-12-28'], VA2025BTL: [304, 384, '2026-12-28'],
  VA2026NL: [343, 377, '2026-12-28'], VA2026BTL: [276, 324, '2026-12-28'],
  VA2027NL: [347, 387, '2026-12-28'], VA2027BTL: [394, 422, '2026-12-28'],
};
