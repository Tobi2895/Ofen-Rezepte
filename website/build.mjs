// Baut aus allen Dateien in rezepte/*.md eine statische Webseite nach website/dist/.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, mkdirSync, writeFileSync, rmSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { dish } from './form.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..', 'rezepte');
const out = join(here, 'dist');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
marked.use({ renderer: { html: (t) => esc(t.text) } });
const inline = (s) => marked.parseInline(s);
const plain = (s) => s.replace(/[*_`]/g, '').trim();

function parse(slug, md) {
  const r = { slug, title: '', intro: [], tags: [], ingredients: [], steps: [], shop: [], notes: [] };
  let section = 'intro';
  let shopTitle = '';
  const enter = (name) => {
    if (/einkauf/i.test(name)) {
      section = 'shop';
      shopTitle = '';
      r.shopName = name.replace(/einkaufsliste/i, '').replace(/[()]/g, '').trim();
    } else if (/zutaten/i.test(name)) section = 'ingredients';
    else if (/schritte|zubereitung/i.test(name)) section = 'steps';
    else if (/^rezept$/i.test(name)) section = 'intro';
    else {
      section = 'notes';
      r.notes.push(`<h3>${inline(name)}</h3>`);
    }
  };

  for (const t of marked.lexer(md)) {
    if (t.type === 'space' || t.type === 'hr') continue;
    if (t.type === 'heading') {
      if (t.depth === 1 && !r.title) r.title = plain(t.text).replace(/\s*\([^)]*\)\s*$/, '');
      else enter(plain(t.text));
      continue;
    }
    if (t.type === 'paragraph') {
      const text = t.text.trim();
      const onlyBold = text.match(/^\*\*([^*]+?):?\*\*:?$/);
      if (onlyBold) enter(onlyBold[1]);
      else if (section === 'intro' && /^_[^]*_$/.test(text)) readMeta(r, text.slice(1, -1));
      else if (section === 'intro') r.intro.push(inline(text));
      else if (section === 'shop' && text.endsWith(':')) shopTitle = plain(text.slice(0, -1));
      else for (const line of text.split('\n')) r.notes.push(`<p>${note(line)}</p>`);
      continue;
    }
    if (t.type === 'list' && section !== 'notes' && section !== 'intro') {
      const items = t.items.map((i) => i.text.replace(/^\[[ xX]\]\s*/, ''));
      if (section === 'shop') r.shop.push({ title: shopTitle, items });
      else r[section].push(...items);
      continue;
    }
    r.notes.push(marked.parser([t])); // Unbekanntes nie verschlucken
  }
  r.title ||= slug;
  return r;
}

const note = (line) => inline(line.replace(/^([^*:.]{2,40}:)(\s)/, '**$1**$2'));

function readMeta(r, text) {
  const total = text.match(/Gesamtzeit:?\s*(?:ca\.\s*)?(\d+)(?:\s*[–-]\s*(\d+))?/i);
  if (total) {
    r.time = Number(total[2] ?? total[1]);
    r.timeText = total[2] ? `${total[1]}–${total[2]}` : total[1];
  }
  r.fast = Number(text.match(/Schnell-Variante:?\s*(?:ca\.\s*)?(\d+)/i)?.[1]) || undefined;
  r.oven = text.match(/([\d–-]+) Min\. im Ofen/)?.[1];
  for (const part of text.split('·').map((p) => p.trim())) {
    if (/^(vegetarisch|vegan)$/i.test(part)) r.tags.push(part.toLowerCase());
    else if (!/Min\.|vorheizen/i.test(part)) r.intro.push(inline(part[0].toUpperCase() + part.slice(1)));
  }
}

const icon = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect y="5" width="32" height="22" rx="7" fill="#0f4b55"/><rect x="4" y="8" width="24" height="16" rx="4" fill="#d8432f"/><circle cx="11" cy="14" r="3" fill="#fff4dc"/><circle cx="20" cy="18" r="3" fill="#fff4dc"/><circle cx="21" cy="12" r="2" fill="#6fa544"/></svg>')}`;

// Läuft vor dem ersten Bild: gewählten Modus setzen und beim Zurückgehen die passende Form finden
const early = `(() => {
let mode = 'dark';
try { mode = localStorage.getItem('modus') === 'light' ? 'light' : 'dark'; } catch {}
document.documentElement.dataset.theme = mode;
addEventListener('pagereveal', (e) => {
  const from = e.viewTransition && window.navigation?.activation?.from?.url;
  const card = from && [...document.querySelectorAll('.card a')].find((a) => a.href === from);
  if (!card) return;
  card.classList.add('morph');
  e.viewTransition.finished.finally(() => card.classList.remove('morph'));
});
})();`;

// Neuer Inhalt, neue Adresse: So mischt der Browser nie eine neue Seite mit altem Design aus dem Zwischenspeicher
const versioned = (f) => `${f}?v=${createHash('sha256').update(readFileSync(join(here, f))).digest('hex').slice(0, 10)}`;

const page = ({ title, root, body, cls, left }) => `<!doctype html>
<html lang="de" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#000">
<title>${esc(title)}</title>
<link rel="icon" href="${icon}">
<link rel="expect" href="#ende" blocking="render">
<script>${early}</script>
<link rel="stylesheet" href="${root}${versioned('style.css')}">
<script src="${root}${versioned('app.js')}" defer></script>
</head>
<body class="${cls}">
<nav class="bar glass">${left}
<button type="button" class="mode" role="switch" aria-checked="true"><span>Dunkelmodus</span><i aria-hidden="true"></i></button>
</nav>
${body}
<div id="ende"></div>
</body>
</html>
`;

const times = (r) => {
  if (!r.time) return '';
  return `<p class="times"><span><strong>${r.timeText}</strong> Min.</span>${r.fast ? `<span class="fast">schnell in <strong>${r.fast}</strong> Min.</span>` : ''}</p>`;
};

const card = (r) => `<li class="card" data-time="${r.fast ?? r.time ?? 999}" data-search="${esc(plain([r.title, ...r.tags, ...r.ingredients].join(' ')).toLowerCase())}">
<a href="rezept/${encodeURIComponent(r.slug)}.html">
${dish(r)}
<div class="label glass"><h2>${esc(r.title)}</h2>${times(r)}</div>
</a></li>`;

const index = (all) => page({
  title: 'Ofen-Rezepte', root: '', cls: 'home', left: '<span class="brand">Ofen-Rezepte</span>',
  body: `<header class="hero">
<h1>Alles in die Form, ab in den Ofen</h1>
<div class="show">${dish([...all].sort((a, b) => b.ingredients.length - a.ingredients.length)[0], 'gross')}</div>
<form class="finder glass" role="search">
<label for="q">Was hast du da?</label>
<input id="q" type="search" placeholder="z. B. Feta, Spinat, Gnocchi" autocomplete="off">
<fieldset><legend>Wie viel Zeit?</legend>
<label><input type="radio" name="t" value="999" checked><span>Egal</span></label>
<label><input type="radio" name="t" value="30"><span>Bis 30 Min.</span></label>
<label><input type="radio" name="t" value="40"><span>Bis 40 Min.</span></label>
</fieldset>
</form>
</header>
<main>
<p class="count" role="status">${all.length} Rezepte, die schnellsten zuerst</p>
<ul class="grid">
${all.map(card).join('\n')}
</ul>
<p class="empty glass" hidden>Kein Rezept passt dazu. Such nach einer anderen Zutat oder wähle mehr Zeit.</p>
</main>
<dialog class="sheet"><article class="leaf"><button type="button" class="close" aria-label="Rezept schließen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="scroll"></div></article><button type="button" class="step prev" aria-label="Voriges Rezept"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="step next" aria-label="Nächstes Rezept"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button><p class="now" role="status"></p></dialog>`,
});

const checklist = (r) => r.shop.map((g) => `${g.title ? `<h3>${esc(g.title)}</h3>` : ''}<ul class="checks">
${g.items.map((i) => `<li><label><input type="checkbox"><span>${inline(i)}</span></label></li>`).join('\n')}
</ul>`).join('\n');

const recipe = (r) => page({
  title: `${r.title} – Ofen-Rezepte`, root: '../', cls: 'recipe', left: '<a class="back" href="../index.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Alle Rezepte</a>',
  body: `<main data-slug="${esc(r.slug)}">
<header class="top">
${dish(r, 'rezept')}
<div class="title">
<h1>${esc(r.title)}</h1>
${r.intro.map((i) => `<p class="intro">${i}</p>`).join('')}
${times(r)}
${r.tags.length ? `<p class="tags">${r.tags.map(esc).join(', ')}</p>` : ''}
</div>
</header>
<div class="cols">
<div class="col">
<section class="glass ingredients"><h2>Zutaten</h2><ul>
${r.ingredients.map((i) => `<li>${inline(i)}</li>`).join('\n')}
</ul></section>
${r.shop.length ? `<section class="glass shop"><h2>Einkaufsliste</h2>
${r.shopName ? `<p class="where">${esc(r.shopName[0].toUpperCase() + r.shopName.slice(1))}</p>` : ''}
${checklist(r)}
<div class="actions"><button type="button" class="copy">Offene Sachen kopieren</button><button type="button" class="reset">Haken entfernen</button></div>
<p class="said" role="status"></p>
</section>` : ''}
</div>
<div class="col">
<section class="glass steps"><h2>So geht’s</h2><ol>
${r.steps.map((s) => `<li><div>${inline(s)}</div></li>`).join('\n')}
</ol></section>
${r.notes.length ? `<section class="glass notes"><h2>Tipps und Varianten</h2>
${r.notes.join('\n')}
</section>` : ''}
</div>
</div>
</main>`,
});

const recipes = readdirSync(src).filter((f) => f.endsWith('.md')).map((f) => {
  const r = parse(f.slice(0, -3), readFileSync(join(src, f), 'utf8'));
  for (const [k, name] of [['ingredients', 'Zutaten'], ['steps', 'Schritte'], ['shop', 'Einkaufsliste']])
    if (!r[k].length) console.log(`::warning file=rezepte/${f}::${name} nicht erkannt`);
  if (!r.time) console.log(`::warning file=rezepte/${f}::Gesamtzeit nicht erkannt`);
  return r;
}).sort((a, b) => (a.fast ?? a.time ?? 999) - (b.fast ?? b.time ?? 999) || a.title.localeCompare(b.title, 'de'));

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'rezept'), { recursive: true });
writeFileSync(join(out, 'index.html'), index(recipes));
for (const r of recipes) writeFileSync(join(out, 'rezept', `${r.slug}.html`), recipe(r));
for (const f of ['style.css', 'app.js']) copyFileSync(join(here, f), join(out, f));
copyFileSync(join(here, 'node_modules/@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2'), join(out, 'gabarito.woff2'));
console.log(`${recipes.length} Rezepte gebaut`);
