// The static pages without an app of their own (build/seo.py): the language link remembers the choice, as the switch on the other pages does.
import { remember } from '/app/langs.js';
document.getElementById('lang')?.addEventListener('click', (e) => remember(e.currentTarget.getAttribute('hreflang')));
