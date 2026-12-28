// Seite „Einkaufsliste“: ausgewählte und geplante Rezepte, zusammengezählt und nach Regalen sortiert
import { leftovers, merge, usesFor } from './logik.js';
import { costText } from './naehrwerte.js';

const { store, DAYS } = window.planung;
const recipes = JSON.parse(document.getElementById('daten').textContent);
const bySlug = new Map(recipes.map((r) => [r.slug, r]));
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const $ = (s) => document.querySelector(s);

// Haken merken sich den ganzen Text: Wird später mehr gebraucht, ist der Posten wieder offen
const ticks = () => { const t = store.read('auswahl-haken', {}); return Array.isArray(t) ? {} : t; };
const entries = () => store.entries().filter((e) => bySlug.has(e.slug));
const add = (slug) => { store.setList({ ...store.list(), [slug]: 2 }); show(); };

function change({ day, slug }, p) { // p = 0 entfernt
  if (day) {
    const plan = store.plan();
    if (p) plan[day].p = p; else delete plan[day];
    store.setPlan(plan);
  }
  const list = store.list();
  if (slug in list) { if (p) list[slug] = p; else delete list[slug]; store.setList(list); }
}

function show() {
  const on = entries();
  $('.chosen').replaceChildren(...on.map((e) => {
    const r = bySlug.get(e.slug);
    const form = el('form', { className: 'portions' }, el('fieldset', {}, el('legend', { textContent: `Portionen für ${r.title}`, className: 'hush' }),
      ...[2, 3, 4].map((n) => el('label', {}, el('input', { type: 'radio', name: 'p', value: n, checked: e.p === n }), el('span', { textContent: n })))));
    form.addEventListener('change', () => { change(e, Number(form.p.value)); showList(); });
    const x = el('button', { type: 'button', className: 'out', ariaLabel: `${r.title} ${e.day ? 'aus dem Wochenplan ' : ''}entfernen`, textContent: '×' });
    x.addEventListener('click', () => { change(e, 0); show(); });
    const name = el('div', {}, el('a', { href: `rezept/${encodeURIComponent(r.slug)}.html`, textContent: r.title }));
    if (e.day) name.append(el('small', { textContent: `Wochenplan, ${DAYS[e.day]}` }));
    return el('li', {}, name, form, x);
  }));
  const off = recipes.filter((r) => !on.some((e) => e.slug === r.slug));
  $('.more').replaceChildren(...off.map((r) => {
    const b = el('button', { type: 'button', textContent: r.title });
    b.addEventListener('click', () => add(r.slug));
    return el('li', {}, b);
  }));
  $('.add-more').hidden = !off.length;
  $('.nothing').hidden = on.length > 0;
  $('.empty-all').textContent = on.some((e) => e.day) ? 'Liste und Wochenplan leeren' : 'Liste leeren';
  showList();
}

function showList() {
  const on = entries();
  const chosen = on.map((e) => ({ items: bySlug.get(e.slug).items, factor: e.p / 2, title: bySlug.get(e.slug).title, euro: bySlug.get(e.slug).euro }));
  const items = merge(chosen);
  const done = ticks();
  const row = (i) => {
    const box = el('input', { type: 'checkbox', checked: done[i.key] === i.text });
    box.addEventListener('change', () => {
      const t = ticks();
      if (box.checked) t[i.key] = i.text; else delete t[i.key];
      store.write('auswahl-haken', t);
    });
    const text = el('span', {}, el('b', { textContent: i.text }));
    if (on.length > 1 && !i.basic) text.append(el('small', { textContent: `für ${i.from.join(', ')}` }));
    return el('li', {}, el('label', {}, box, text));
  };
  const goods = items.filter((i) => !i.basic);
  $('.buy').replaceChildren(...[...new Set(goods.map((i) => i.shelf))].flatMap((s) => [
    el('h3', { textContent: s }), el('ul', { className: 'checks' }, ...goods.filter((i) => i.shelf === s).map(row))]));
  $('.basics').replaceChildren(...items.filter((i) => i.basic).map(row));
  $('.result').hidden = !on.length;
  if (on.length) {
    const { paid, note } = costText(chosen);
    $('.cost b').textContent = `Zusammen ${paid}`;
    $('.cost .hint').textContent = note;
  }

  const rests = leftovers(chosen).map((l) => [l, usesFor(l, recipes, on.map((e) => e.slug)).slice(0, 3)]).filter(([, u]) => u.length);
  $('.rest').hidden = !rests.length;
  $('.rests').replaceChildren(...rests.flatMap(([l, uses]) => [el('h3', { textContent: `${l.text} übrig` }), el('ul', {}, ...uses.map((u) => {
    const b = el('button', { type: 'button', className: 'plus', ariaLabel: `${u.title} zur Liste`, textContent: '+' });
    b.addEventListener('click', () => add(u.slug));
    return el('li', {}, el('div', {}, el('a', { href: `rezept/${encodeURIComponent(u.slug)}.html`, textContent: u.title }), el('small', { textContent: u.note })), b);
  }))]));
}

$('.result .copy').addEventListener('click', async () => {
  const open = [...document.querySelectorAll('.result input:not(:checked)')].map((b) => b.nextElementSibling.firstChild.textContent);
  try {
    await navigator.clipboard.writeText(open.join('\n'));
    $('.said').textContent = open.length ? `${open.length} Sachen kopiert` : 'Alles abgehakt, nichts zu kopieren';
  } catch { $('.said').textContent = 'Kopieren geht in diesem Browser nicht. Markiere die Liste und kopiere sie von Hand.'; }
});
$('.untick').addEventListener('click', () => { store.write('auswahl-haken', {}); showList(); });
$('.empty-all').addEventListener('click', () => { store.setPlan({}); store.setList({}); store.write('auswahl-haken', {}); show(); });
$('.add-more').open = !entries().length; // mit Rezepten auf der Liste eingeklappt
addEventListener('pageshow', (e) => { if (e.persisted) show(); });
show();
