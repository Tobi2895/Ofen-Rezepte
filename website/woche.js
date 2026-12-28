// Seite „Wochenplan“: ein Rezept pro Tag, die Einkaufsliste rechnet automatisch mit
import { arrange, fillWeek, freshRests, leftovers, taste, usesFor } from './logik.js';
import { costText } from './naehrwerte.js';

const { store, DAYS, cookbook } = window.planung;
const recipes = JSON.parse(document.getElementById('daten').textContent);
const bySlug = new Map(recipes.map((r) => [r.slug, r]));
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const $ = (s) => document.querySelector(s);
const picker = $('.picker');
const today = ['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'][new Date().getDay()];

// Wünsche für den Vorschlag und die vorgeschlagenen Tage ({ mo: rezept }), beides bleibt gespeichert
const fill = $('.fill');
let { auto = {}, ...wish } = { days: Object.keys(DAYS), max: 999, ...store.read('wochen-wunsch', {}) };
for (const b of fill.d) b.checked = wish.days.includes(b.value);
fill.t.value = wish.max;
const keep = () => store.write('wochen-wunsch', { ...wish, auto });
const free = (plan) => Object.keys(DAYS).filter((d) => wish.days.includes(d) && !bySlug.has(plan[d]?.slug));
const cook = (e) => ({ items: bySlug.get(e.slug).items, factor: e.p / 2, title: bySlug.get(e.slug).title, euro: bySlug.get(e.slug).euro });

const put = (day, entry) => {
  $('.fill .said').textContent = '';
  const plan = store.plan();
  if (entry) plan[day] = entry; else delete plan[day];
  store.setPlan(plan);
  show();
};

function show(focus) {
  const plan = store.plan();
  $('.days').replaceChildren(...Object.entries(DAYS).map(([day, name]) => {
    const entry = plan[day];
    const r = entry && bySlug.get(entry.slug);
    const head = el('h2', { textContent: name });
    if (day === today) head.append(el('small', { textContent: 'heute' }));
    const li = el('li', { className: `glass day${r ? '' : ' free'}${day === today ? ' today' : ''}` },
      el('img', { src: r ? r.img : $('.days').dataset.empty, alt: '', width: 400, height: 300 }), head);
    if (!r) {
      const b = el('button', { type: 'button', className: 'choose', textContent: 'Wählen', ariaLabel: `Rezept für ${name} wählen` });
      b.addEventListener('click', () => choose(day));
      li.append(b);
      return li;
    }
    const form = el('form', { className: 'portions' }, el('fieldset', {}, el('legend', { textContent: `Portionen am ${name}`, className: 'hush' }),
      ...[2, 3, 4].map((n) => el('label', {}, el('input', { type: 'radio', name: 'p', value: n, checked: entry.p === n }), el('span', { textContent: n })))));
    form.addEventListener('change', () => { const p = store.plan(); p[day].p = Number(form.p.value); store.setPlan(p); show(day); });
    const swap = el('button', { type: 'button', className: 'swap', textContent: 'Tauschen', ariaLabel: `Rezept für ${name} tauschen` });
    swap.addEventListener('click', () => choose(day));
    const x = el('button', { type: 'button', className: 'out', ariaLabel: `${name} frei machen`, textContent: '×' });
    x.addEventListener('click', () => put(day));
    li.append(el('div', { className: 'dish-name' }, el('a', { href: `rezept/${encodeURIComponent(r.slug)}.html`, textContent: r.title }),
      el('small', { textContent: `${r.time} Min.${r.fast ? `, schnell in ${r.fast} Min.` : ''}` })), form, swap, x);
    return li;
  }));
  const cooked = Object.keys(DAYS).filter((d) => bySlug.has(plan[d]?.slug)).map((d) => cook(plan[d]));
  // Nach dem Neuzeichnen steht die Tastatur wieder auf der gewählten Portion
  if (typeof focus === 'string') $('.days').children[Object.keys(DAYS).indexOf(focus)].querySelector('input:checked').focus({ preventScroll: true });
  $('.cost').hidden = !cooked.length;
  if (cooked.length) {
    const { paid, note } = costText(cooked);
    $('.cost b').textContent = paid;
    $('.cost p').textContent = note;
  }
  auto = Object.fromEntries(Object.entries(auto).filter(([d, slug]) => plan[d]?.slug === slug)); // von Hand Geändertes bleibt
  const again = !free(plan).length && Object.keys(auto).length > 0;
  $('.clear').hidden = !Object.keys(plan).length;
  $('.auto').textContent = again ? 'Andere Vorschläge' : 'Freie Tage füllen';
  $('.auto').disabled = !wish.days.length || (!again && !free(plan).length);
}

// Freie Tage füllen. Nochmal tippen tauscht nur die Vorschläge, nicht das selbst Gewählte.
fill.addEventListener('submit', (e) => e.preventDefault());
fill.addEventListener('change', () => {
  wish = { days: [...fill.d].filter((b) => b.checked).map((b) => b.value), max: Number(fill.t.value) };
  $('.fill .said').textContent = '';
  show();
  keep();
});
$('.auto').addEventListener('click', () => {
  const plan = store.plan();
  const again = !free(plan).length;
  const old = again ? Object.values(auto) : [];
  if (again) for (const d in auto) delete plan[d];
  store.setPlan(plan);
  const days = free(plan);
  const others = store.entries().filter((e) => bySlug.has(e.slug));
  const taken = others.map((e) => e.slug);
  const fits = recipes.filter((r) => r.quick <= wish.max && !taken.includes(r.slug));
  // Beim Neumischen soll wirklich etwas anderes kommen, soweit genug Rezepte da sind
  const mixed = old.filter((s) => fits.some((r) => r.slug === s)).sort(() => Math.random() - 0.5);
  const skip = mixed.slice(0, Math.max(0, fits.length - days.length));
  const picked = fillWeek(fits, others.map(cook), days.length, skip, Math.random, (r) => taste(cookbook.of(r.slug)));
  const all = Object.keys(DAYS);
  const found = arrange(all.map((d) => bySlug.get(plan[d]?.slug)), days.map((d) => all.indexOf(d)), picked);
  if (again) auto = {};
  found.forEach((r, i) => {
    plan[days[i]] = { slug: r.slug, title: r.title, p: 2 };
    auto[days[i]] = r.slug;
  });
  store.setPlan(plan);
  show();
  keep();
  const left = freshRests(store.entries().filter((e) => bySlug.has(e.slug)).map(cook));
  const open = days.length - found.length;
  $('.fill .said').textContent = [
    found.length ? `${found.length} ${found.length === 1 ? 'Tag' : 'Tage'} gefüllt.` : '',
    open ? `Mehr passende Rezepte gibt es nicht, ${open} ${open === 1 ? 'Tag bleibt' : 'Tage bleiben'} frei. Erlaube mehr Zeit, dann geht es weiter.` : '',
    left.length ? `Aus offenen Packungen bleibt übrig: ${left.map((l) => l.text).join(', ')}.` : 'Von frischen Sachen bleibt nichts übrig.',
  ].filter(Boolean).join(' ');
});

// Auswahl: Rezepte, die Reste der übrigen Woche verwerten, stehen oben
function choose(day) {
  const others = store.entries().filter((e) => e.day !== day && bySlug.has(e.slug));
  const rests = leftovers(others.map((e) => ({ items: bySlug.get(e.slug).items, factor: e.p / 2, title: '' })));
  const planned = new Map(others.filter((e) => e.day).map((e) => [e.slug, DAYS[e.day]]));
  const tips = new Map();
  for (const l of rests) for (const u of usesFor(l, recipes, [...planned.keys()])) tips.set(u.slug, [...(tips.get(u.slug) ?? []), { ...u, rest: l.text }]);
  const score = (r) => (tips.get(r.slug) ?? []).reduce((n, u) => n + u.cover, 0) - (planned.has(r.slug) ? 10 : 0);
  $('#wahl').textContent = `Rezept für ${DAYS[day]}`;
  $('.options').replaceChildren(...[...recipes].sort((a, b) => score(b) - score(a)).map((r) => {
    const b = el('button', { type: 'button' }, el('img', { src: r.img, alt: '', width: 400, height: 300 }), el('b', { textContent: r.title }), el('small', { textContent: `${r.fast ?? r.time} Min.${planned.has(r.slug) ? `, schon am ${planned.get(r.slug)}` : ''}` }));
    for (const u of tips.get(r.slug) ?? []) b.append(el('small', { className: 'tip', textContent: `Verwertet ${u.rest}${u.cover < 1 ? ' (deckt einen Teil)' : ''}` }));
    b.addEventListener('click', () => { picker.close(); put(day, { slug: r.slug, title: r.title, p: store.plan()[day]?.p ?? 2 }); });
    return el('li', {}, b);
  }));
  picker.tabIndex = -1;
  picker.showModal();
  picker.focus({ preventScroll: true }); // sonst markiert der Browser das X
  $('.options').scrollTop = 0;
}
$('.picker .close').addEventListener('click', () => picker.close());
picker.addEventListener('click', (e) => { if (e.target === picker) picker.close(); });
$('.clear').addEventListener('click', () => { store.setPlan({}); $('.fill .said').textContent = ''; show(); keep(); });
addEventListener('pageshow', (e) => { if (e.persisted) show(); });
show();
