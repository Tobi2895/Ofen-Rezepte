// Seite „Einkaufsliste“: ausgewählte Rezepte und die zusammengezählte Liste
import { merge } from './logik.js';

const recipes = JSON.parse(document.getElementById('daten').textContent);
const read = (key, empty) => { try { return JSON.parse(localStorage.getItem(key)) ?? empty; } catch { return empty; } };
const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const $ = (s) => document.querySelector(s);

let chosen = read('auswahl', {}); // { rezept: Portionen }
let done = new Set(read('auswahl-haken', []));

function save() {
  write('auswahl', chosen);
  write('auswahl-haken', [...done]);
  dispatchEvent(new Event('auswahl'));
}

function show() {
  const on = recipes.filter((r) => chosen[r.slug]);
  const off = recipes.filter((r) => !chosen[r.slug]);
  $('.chosen').replaceChildren(...on.map((r) => {
    const form = el('form', { className: 'portions' }, el('fieldset', {}, el('legend', { textContent: `Portionen für ${r.title}`, className: 'hush' }),
      ...[2, 3, 4].map((n) => el('label', {}, el('input', { type: 'radio', name: 'p', value: n, checked: chosen[r.slug] === n }), el('span', { textContent: n })))));
    form.addEventListener('change', () => { chosen[r.slug] = Number(form.p.value); save(); showList(); });
    const x = el('button', { type: 'button', className: 'out', ariaLabel: `${r.title} entfernen`, textContent: '×' });
    x.addEventListener('click', () => { delete chosen[r.slug]; save(); show(); });
    return el('li', {}, el('a', { href: `rezept/${encodeURIComponent(r.slug)}.html`, textContent: r.title }), form, x);
  }));
  $('.more').replaceChildren(...off.map((r) => {
    const b = el('button', { type: 'button', textContent: r.title });
    b.addEventListener('click', () => { chosen[r.slug] = 2; save(); show(); });
    return el('li', {}, b);
  }));
  $('.add-more').hidden = !off.length;
  $('.nothing').hidden = on.length > 0;
  showList();
}

function showList() {
  const on = recipes.filter((r) => chosen[r.slug]);
  const items = merge(on.map((r) => ({ items: r.items, factor: chosen[r.slug] / 2, title: r.title })));
  const row = (i) => {
    const box = el('input', { type: 'checkbox', checked: done.has(i.key) });
    box.addEventListener('change', () => { if (box.checked) done.add(i.key); else done.delete(i.key); save(); });
    const text = el('span', {}, el('b', { textContent: i.text }));
    if (on.length > 1 && !i.basic) text.append(el('small', { textContent: `für ${i.from.join(', ')}` }));
    return el('li', {}, el('label', {}, box, text));
  };
  $('.buy').replaceChildren(...items.filter((i) => !i.basic).map(row));
  $('.basics').replaceChildren(...items.filter((i) => i.basic).map(row));
  $('.result').hidden = !on.length;
}

$('.result .copy').addEventListener('click', async () => {
  const open = [...document.querySelectorAll('.result input:not(:checked)')].map((b) => b.nextElementSibling.firstChild.textContent);
  try {
    await navigator.clipboard.writeText(open.join('\n'));
    $('.said').textContent = open.length ? `${open.length} Sachen kopiert` : 'Alles abgehakt, nichts zu kopieren';
  } catch { $('.said').textContent = 'Kopieren geht in diesem Browser nicht. Markiere die Liste und kopiere sie von Hand.'; }
});
$('.result .empty-all').addEventListener('click', () => { chosen = {}; done = new Set(); save(); show(); });
addEventListener('pageshow', (e) => { if (e.persisted) { chosen = read('auswahl', {}); done = new Set(read('auswahl-haken', [])); show(); } });
show();
