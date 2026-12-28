// Seite „Wochenplan“: ein Rezept pro Tag, die Einkaufsliste rechnet automatisch mit
import { fillWeek, freshRests, leftovers, usesFor } from './logik.js';

const { store, DAYS } = window.planung;
const recipes = JSON.parse(document.getElementById('daten').textContent);
const bySlug = new Map(recipes.map((r) => [r.slug, r]));
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const $ = (s) => document.querySelector(s);
const picker = $('.picker');
const today = ['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'][new Date().getDay()];

let auto = {}; // vorgeschlagene Tage: { mo: rezept }

const put = (day, entry) => {
  $('.said').textContent = '';
  const plan = store.plan();
  if (entry) plan[day] = entry; else delete plan[day];
  store.setPlan(plan);
  show();
};

function show() {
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
    form.addEventListener('change', () => { const p = store.plan(); p[day].p = Number(form.p.value); store.setPlan(p); });
    const swap = el('button', { type: 'button', className: 'swap', textContent: 'Tauschen', ariaLabel: `Rezept für ${name} tauschen` });
    swap.addEventListener('click', () => choose(day));
    const x = el('button', { type: 'button', className: 'out', ariaLabel: `${name} frei machen`, textContent: '×' });
    x.addEventListener('click', () => put(day));
    li.append(el('div', { className: 'dish-name' }, el('a', { href: `rezept/${encodeURIComponent(r.slug)}.html`, textContent: r.title }),
      el('small', { textContent: `${r.time} Min.${r.fast ? `, schnell in ${r.fast} Min.` : ''}` })), form, swap, x);
    return li;
  }));
  const free = Object.keys(DAYS).filter((d) => !bySlug.has(plan[d]?.slug)).length;
  auto = Object.fromEntries(Object.entries(auto).filter(([d, slug]) => plan[d]?.slug === slug)); // von Hand Geändertes bleibt
  $('.clear').hidden = !Object.keys(plan).length;
  $('.auto').textContent = free || !Object.keys(auto).length ? 'Freie Tage füllen' : 'Andere Vorschläge';
  $('.auto').hidden = !free && !Object.keys(auto).length;
}

// Freie Tage füllen. Nochmal tippen tauscht nur die Vorschläge, nicht das selbst Gewählte.
const cook = (e) => ({ items: bySlug.get(e.slug).items, factor: e.p / 2, title: bySlug.get(e.slug).title });
$('.auto').addEventListener('click', () => {
  const plan = store.plan();
  const free = Object.keys(DAYS).filter((d) => !bySlug.has(plan[d]?.slug));
  const old = free.length ? [] : Object.values(auto);
  const days = free.length ? free : Object.keys(auto);
  for (const d of days) delete plan[d];
  store.setPlan(plan);
  const rest = store.entries().filter((e) => bySlug.has(e.slug));
  const taken = rest.map((e) => e.slug);
  // Beim Neumischen soll wirklich etwas anderes kommen, soweit genug Rezepte da sind
  const skip = [...taken, ...old.slice(0, Math.max(0, recipes.length - taken.length - days.length))];
  const found = fillWeek(recipes, rest.map(cook), days.length, skip);
  if (!free.length) auto = {};
  found.forEach((r, i) => {
    plan[days[i]] = { slug: r.slug, title: r.title, p: 2 };
    auto[days[i]] = r.slug;
  });
  store.setPlan(plan);
  show();
  const left = freshRests(store.entries().filter((e) => bySlug.has(e.slug)).map(cook));
  $('.said').textContent = `${found.length} ${found.length === 1 ? 'Tag' : 'Tage'} gefüllt. ${left.length ? `Aus offenen Packungen bleibt übrig: ${left.map((l) => l.text).join(', ')}.` : 'Von frischen Sachen bleibt nichts übrig.'}`;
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
$('.clear').addEventListener('click', () => { store.setPlan({}); $('.said').textContent = ''; show(); });
addEventListener('pageshow', (e) => { if (e.persisted) show(); });
show();
