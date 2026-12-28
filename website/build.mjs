// Baut aus allen Dateien in rezepte/*.md eine statische Webseite nach website/dist/.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, mkdirSync, writeFileSync, rmSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { dish, emptyDish, sauce } from './form.mjs';
import { bakeTimes, buyScaled, leftovers, scale, shelf, shopItems, usesFor } from './logik.js';
import { facts } from './naehrwerte.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..', 'rezepte');
const out = join(here, 'dist');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
marked.use({ renderer: { html: (t) => esc(t.text) } });
const inline = (s) => marked.parseInline(s);
const plain = (s) => s.replace(/[*_`]/g, '').trim();

function parse(slug, md) {
  const r = { slug, title: '', intro: [], tags: [], ingredients: [], steps: [], fastIngredients: [], fastSteps: [], fastNotes: [], shop: [], notes: [] };
  let fast = false; // im Abschnitt „Schnell-Variante“?
  let section = 'intro';
  let shopTitle = '';
  const enter = (name) => {
    if (/^schnell/i.test(name)) {
      fast = true;
      section = 'fastNotes';
    } else if (/einkauf/i.test(name)) {
      fast = false;
      section = 'shop';
      shopTitle = '';
      r.shopName = name.replace(/einkaufsliste/i, '').replace(/[()]/g, '').trim();
    } else if (/zutaten/i.test(name)) section = fast ? 'fastIngredients' : 'ingredients';
    else if (/schritte|zubereitung/i.test(name)) section = fast ? 'fastSteps' : 'steps';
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
      else for (const line of text.split('\n')) (fast ? r.fastNotes : r.notes).push(`<p>${note(line)}</p>`);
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
  // Andere Zutaten der Schnell-Variante ersetzen die mit demselben Namen (z. B. Wasser)
  for (const text of r.fastIngredients) {
    const name = text.replace(/^[\d½¼¾,–-]+\s*(g|ml|EL|TL)?\s*/, '').match(/[A-ZÄÖÜ][a-zäöüß]+/)?.[0];
    const i = r.ingredients.findIndex((x) => typeof x === 'string' && new RegExp(`\\b${name}\\b`).test(x));
    if (i < 0) console.log(`::warning file=rezepte/${slug}.md::Schnell-Variante: „${text}“ passt zu keiner Zutat`);
    else (r.swap ??= {})[i] = text;
  }
  r.items = shopItems(r.shop, r.ingredients);
  r.facts = facts(r.ingredients);
  r.bake = { norm: bakeTimes(r.steps), fast: bakeTimes(r.fastSteps) };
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
const MODULES = ['naehrwerte.js', 'app.js', 'liste.js', 'woche.js']; // laden logik.js und naehrwerte.js nach, deshalb zählen die bei der Version mit
const versioned = (f) => `${f}?v=${createHash('sha256').update([f, ...(MODULES.includes(f) ? ['logik.js', 'naehrwerte.js'] : [])].map((x) => readFileSync(join(here, x), 'utf8')).join('')).digest('hex').slice(0, 10)}`;

const page = ({ title, root, body, cls, left, extra = '' }) => `<!doctype html>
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
<script type="module" src="${root}${versioned('app.js')}"></script>${extra}
</head>
<body class="${cls}">
<nav class="bar glass">${left}
<a class="tool" href="${root}woche.html" aria-label="Wochenplan"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14v14H5zM5 10.500h14M8.500 3.500V7M15.500 3.500V7"/></svg><span>Wochenplan</span></a>
<a class="tool cart" href="${root}einkauf.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16l-1.500 11a2 2 0 0 1-2 1.700h-9a2 2 0 0 1-2-1.700zM8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500"/></svg><span>Einkaufsliste</span><b hidden></b></a>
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
<div class="label"><h2>${esc(r.title)}</h2>${times(r)}<p class="hits" hidden></p><p class="was" hidden></p></div>
</a></li>`;

const report = '<div class="actions"><button type="button" class="report"></button></div><p class="told" role="status"></p>';
const index = (all) => page({
  title: 'Ofen-Rezepte', root: '', cls: 'home', left: '<span class="brand">Ofen-Rezepte</span>',
  body: `<header class="hero">
<h1>Alles in die Form, ab in den Ofen</h1>
<div class="show">${dish([...all].sort((a, b) => b.ingredients.length - a.ingredients.length)[0], 'gross')}</div>
<form class="finder glass" role="search">
<label for="q">Was hast du da?</label>
<input id="q" type="search" placeholder="Zutaten, z. B. Feta, Spinat" autocomplete="off">
<fieldset><legend>Wie viel Zeit?</legend>
<label><input type="radio" name="t" value="999" checked><span>Egal</span></label>
<label><input type="radio" name="t" value="30"><span>Bis 30 Min.</span></label>
<label><input type="radio" name="t" value="40"><span>Bis 40 Min.</span></label>
</fieldset>
</form>
</header>
<main>
<div class="row"><p class="count" role="status">${all.length} Rezepte, schnellste zuerst</p><button type="button" class="lucky"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4.500"/><path d="M8.700 8.700h.01M15.300 8.700h.01M12 12h.01M8.700 15.300h.01M15.300 15.300h.01"/></svg>Überrasch mich</button></div>
<ul class="grid">
${all.map(card).join('\n')}
</ul>
<p class="empty glass" hidden>Kein Rezept passt dazu. Such nach einer anderen Zutat oder wähle mehr Zeit.</p>
<section class="glass log" hidden><h2>Deine Rückmeldungen</h2><p class="hint">Kopieren und in den Chat einfügen, dann werden die Rezepte besser.</p>${report}</section>
</main>
<dialog class="sheet"><article class="leaf"><button type="button" class="close" aria-label="Rezept schließen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="scroll"></div></article><button type="button" class="step prev" aria-label="Voriges Rezept"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="step next" aria-label="Nächstes Rezept"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button><p class="now" role="status"></p></dialog>`,
});

// Mengen zum Umrechnen: Text für 2, 3 und 4 Portionen steht fertig in der Seite
const measured = (text) => (scale(text, 2) === text ? inline(text)
  : `<span class="m" data-3="${esc(plain(scale(text, 1.5)))}" data-4="${esc(plain(scale(text, 2)))}">${inline(text)}</span>`);
const stepList = (steps, cls) => `<ol${cls ? ` class="${cls}"` : ''}>
${steps.map((s) => `<li><div>${inline(s)}</div></li>`).join('\n')}
</ol>`;
const choices = (r) => `<div class="choices">${r.fastSteps.length ? `<form class="variant"><fieldset><legend>Variante</legend>
<label><input type="radio" name="v" value="norm" checked><span><span><strong>${r.timeText}</strong> Min.</span></span></label>
<label><input type="radio" name="v" value="fast"><span><span>schnell in <strong>${r.fast}</strong> Min.</span></span></label></fieldset></form>` : times(r)}
<form class="portions"><fieldset><legend>Portionen</legend>
${[2, 3, 4].map((n) => `<label><input type="radio" name="p" value="${n}"${n === 2 ? ' checked' : ''}><span>${n}</span></label>`).join('\n')}</fieldset></form></div>`;

const euro = (n) => `${n.toFixed(2).replace('.', ',')} €`;
const factBlock = ({ facts: f }) => `<section class="glass facts"><h2>Pro Portion</h2>
<dl><div><dt>Energie</dt><dd>${f.kcal} kcal</dd></div><div><dt>Eiweiß</dt><dd>${f.protein} g</dd></div><div><dt>Kohlenhydrate</dt><dd>${f.carbs} g</dd></div><div><dt>Fett</dt><dd>${f.fat} g</dd></div><div><dt>Zutatenpreis</dt><dd>${euro(f.euro)}</dd></div></dl>
<p class="hint">Alles geschätzt, mit typischen Werten und Eigenmarken-Preisen von Dezember 2026. Der Preis zählt nur die verbrauchte Menge, ohne Gewürze und Extras.</p></section>
`;

// „Reste verwerten“: was bei 2, 3 und 4 Portionen übrig bleibt und welches Rezept es braucht
const restBlock = (r) => {
  const blocks = [2, 3, 4].map((p) => {
    const rests = leftovers([{ items: r.items, factor: p / 2, title: r.title }]).map((l) => [l, usesFor(l, recipes, [r.slug]).slice(0, 3)]).filter(([, u]) => u.length);
    return rests.length ? `<div data-p="${p}"${p === 2 ? '' : ' hidden'}>${rests.map(([l, uses]) => `<h3>${esc(l.text)} übrig</h3>
<ul>${uses.map((u) => `<li><a href="${encodeURIComponent(u.slug)}.html">${esc(u.title)}</a><small>${esc(u.note)}</small></li>`).join('')}</ul>`).join('\n')}</div>` : '';
  });
  return blocks.some(Boolean) ? `<section class="glass rest"${blocks[0] ? '' : ' hidden'}><h2>Reste verwerten</h2>\n${blocks.join('\n')}</section>\n` : '';
};

const checklist = (r) => r.shop.map((g) => `${g.title ? `<h3>${esc(g.title)}</h3>` : ''}<ul class="checks">
${g.items.map((i) => {
    const item = r.items.find((x) => x.text === i && !x.basic);
    const [t3, t4] = item ? [1.5, 2].map((f) => esc(buyScaled(item, f))) : [];
    return `<li><label><input type="checkbox"><span${item ? ` class="m" data-3="${t3}" data-4="${t4}"` : ''}>${inline(i)}</span></label></li>`;
  }).join('\n')}
</ul>`).join('\n');

const recipe = (r) => page({
  title: `${r.title} – Ofen-Rezepte`, root: '../', cls: 'recipe', left: '<a class="back" href="../index.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Alle Rezepte</a>',
  body: `<main data-slug="${esc(r.slug)}" data-bake="${esc(JSON.stringify(r.bake))}" style="--sosse:${sauce(r)[0]}">
<header class="top">
${dish(r, 'rezept')}
<div class="title">
<h1>${esc(r.title)}</h1>
${r.intro.map((i) => `<p class="intro">${i}</p>`).join('')}
${choices(r)}
<p class="tags">${[...r.tags, `ca. ${r.facts.kcal} kcal und ${euro(r.facts.euro)} pro Portion`].map(esc).join(', ')}</p>
${r.bake.norm ? `<div class="bake"><button type="button" class="start">Backen starten</button><p class="hint">Zeigt die Restzeit an, klingelt aber nicht.</p>
<div class="oven" hidden><p><b class="left"></b> <span class="task" role="status"></span></p><button type="button" class="stop">Beenden</button></div></div>
` : ''}</div>
</header>
<div class="cols">
<div class="col">
<section class="glass ingredients"><h2>Zutaten</h2><ul>
${r.ingredients.map((i, n) => (r.swap?.[n]
    ? `<li class="v-norm">${measured(i)}</li>\n<li class="v-fast">${measured(r.swap[n])}</li>` : `<li>${measured(i)}</li>`)).join('\n')}
</ul><p class="bigger" hidden>Nimm eine größere oder zweite Form und rechne mit 5–10 Min. mehr Backzeit (geschätzt).</p></section>
${r.shop.length ? `<section class="glass shop"><h2>Einkaufsliste</h2>
${r.shopName ? `<p class="where">${esc(r.shopName[0].toUpperCase() + r.shopName.slice(1))}</p>` : ''}
${checklist(r)}
<button type="button" class="collect" aria-pressed="false">Zur gemeinsamen Einkaufsliste</button>
<label class="plan">Im Wochenplan <select class="plan-day"></select></label>
<div class="actions"><button type="button" class="copy">Offene Sachen kopieren</button><button type="button" class="reset">Haken entfernen</button></div>
<p class="said" role="status"></p>
</section>` : ''}
</div>
<div class="col">
<section class="glass steps"><h2>So geht’s</h2>
${stepList(r.steps, r.fastSteps.length ? 'v-norm' : '')}
${r.fastSteps.length ? `${stepList(r.fastSteps, 'v-fast')}
<div class="v-fast hint">${r.fastNotes.join('')}</div>` : ''}</section>
<section class="glass cooked"><h2>Schon gekocht?</h2>
<form><fieldset class="stars"><legend>Wie war’s?</legend>
${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="s" value="${n}" aria-label="${n} ${n === 1 ? 'Stern' : 'Sterne'}"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/></svg></span></label>`).join('\n')}</fieldset>
<label class="remark">Was soll anders werden?<textarea name="n" rows="2" maxlength="500" placeholder="z. B. 5 Min. länger, Soße zu dünn"></textarea></label>
<button type="submit" class="done">Als gekocht speichern</button><p class="noted" role="status"></p></form>
<ul class="past"></ul>
<div class="send" hidden>${report}</div></section>
${r.notes.length ? `<section class="glass notes"><h2>Tipps und Varianten</h2>
<p class="bigger" hidden>Mengen in den Tipps gelten für 2 Portionen.</p>
${r.notes.join('\n')}
</section>` : ''}
${restBlock(r)}${factBlock(r)}</div>
</div>
<nav class="tabs" aria-label="Abschnitte">${[['zutaten', 'Zutaten'], ['schritte', 'Schritte'], ['einkaufen', 'Einkaufen']].map(([k, name]) => `<button type="button" data-to="${k}" aria-pressed="false">${name}</button>`).join('')}</nav>
</main>`,
});

const data = (all, pictures) => `<script type="application/json" id="daten">${JSON.stringify(all.map((r) => ({ slug: r.slug, title: r.title, time: r.timeText, fast: r.fast, quick: r.fast ?? r.time, euro: r.facts.euro, items: r.items.map(({ text, ...i }) => i), ...(pictures && { img: picture(r.slug, dish(r)) }) }))).replace(/</g, '\\u003c')}</script>`;

// Kleine Bilder für den Wochenplan als eigene Dateien, mit Version in der Adresse
const pictures = new Map();
const picture = (name, svg) => {
  pictures.set(`${name}.svg`, svg);
  return `form/${encodeURIComponent(name)}.svg?v=${createHash('sha256').update(svg).digest('hex').slice(0, 10)}`;
};

const shopping = (all) => page({
  title: 'Einkaufsliste – Ofen-Rezepte', root: '', cls: 'recipe list',
  left: '<a class="back" href="index.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Alle Rezepte</a>',
  extra: `\n<script type="module" src="${versioned('liste.js')}"></script>`,
  body: `<main>
<h1>Einkaufsliste</h1>
<div class="cols">
<div class="col"><section class="glass"><h2>Diese Rezepte</h2>
<p class="nothing">Noch nichts ausgewählt. Tippe unten auf ein Rezept.</p>
<ul class="chosen"></ul>
<details class="add-more" open><summary>Rezept hinzufügen</summary><ul class="more"></ul></details></section>
<section class="glass rest" hidden><h2>Reste verwerten</h2><div class="rests"></div></section></div>
<div class="col"><section class="glass result" hidden><h2>Einkaufen</h2>
<div class="cost"><p><b></b></p><p class="hint"></p></div>
<div class="buy"></div>
<h3>Falls nicht zu Hause</h3><ul class="checks basics"></ul>
<div class="actions"><button type="button" class="copy">Offene Sachen kopieren</button><button type="button" class="untick">Haken entfernen</button><button type="button" class="empty-all">Liste leeren</button></div>
<p class="said" role="status"></p></section></div>
</div>
</main>
${data(all)}`,
});

const week = (all) => page({
  title: 'Wochenplan – Ofen-Rezepte', root: '', cls: 'recipe list',
  left: '<a class="back" href="index.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Alle Rezepte</a>',
  extra: `\n<script type="module" src="${versioned('woche.js')}"></script>`,
  body: `<main>
<h1>Wochenplan</h1>
<form class="fill glass">
<fieldset class="wdays"><legend>Welche Tage?</legend>
${Object.entries({ mo: 'Montag', di: 'Dienstag', mi: 'Mittwoch', do: 'Donnerstag', fr: 'Freitag', sa: 'Samstag', so: 'Sonntag' }).map(([d, name]) => `<label><input type="checkbox" name="d" value="${d}" checked aria-label="${name}"><span>${name.slice(0, 2)}</span></label>`).join('\n')}
</fieldset>
<fieldset class="wtime"><legend>Höchstens wie lange?</legend>
<label><input type="radio" name="t" value="999" checked><span>Egal</span></label>
${[30, 35, 40].map((n) => `<label><input type="radio" name="t" value="${n}" aria-label="${n} Minuten"><span>${n} Min.</span></label>`).join('\n')}
</fieldset><button type="button" class="auto">Freie Tage füllen</button><p class="said" role="status"></p></form>
<ul class="days" data-empty="${picture('leer', emptyDish)}"></ul>
<section class="glass cost" hidden><h2>Einkauf für die Woche <b></b></h2><p></p></section>
<div class="actions"><a class="go" href="einkauf.html">Zur Einkaufsliste</a><button type="button" class="clear">Woche leeren</button></div>
</main>
<dialog class="picker glass" aria-labelledby="wahl"><header><h2 id="wahl"></h2><button type="button" class="close" aria-label="Schließen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header><ul class="options"></ul></dialog>
${data(all, true)}`,
});

const recipes = readdirSync(src).filter((f) => f.endsWith('.md')).map((f) => {
  const r = parse(f.slice(0, -3), readFileSync(join(src, f), 'utf8'));
  for (const [k, name] of [['ingredients', 'Zutaten'], ['steps', 'Schritte'], ['shop', 'Einkaufsliste']])
    if (!r[k].length) console.log(`::warning file=rezepte/${f}::${name} nicht erkannt`);
  for (const i of r.items) if (!i.basic && shelf(i.name) === 'Sonstiges') console.log(`::warning file=rezepte/${f}::Kein Regal für „${i.name}“ (logik.js)`);
  for (const u of r.facts.unknown) console.log(`::warning file=rezepte/${f}::Nährwert fehlt für „${u}“ (naehrwerte.js)`);
  if (r.fast && !r.fastSteps.length) console.log(`::warning file=rezepte/${f}::Schnell-Variante hat keine eigenen Schritte`);
  if (!r.bake.norm) console.log(`::warning file=rezepte/${f}::Backzeit in den Schritten nicht erkannt (bakeTimes in logik.js)`);
  if (!r.time) console.log(`::warning file=rezepte/${f}::Gesamtzeit nicht erkannt`);
  return r;
}).sort((a, b) => (a.fast ?? a.time ?? 999) - (b.fast ?? b.time ?? 999) || a.title.localeCompare(b.title, 'de'));

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'rezept'), { recursive: true });
writeFileSync(join(out, 'index.html'), index(recipes));
for (const r of recipes) writeFileSync(join(out, 'rezept', `${r.slug}.html`), recipe(r));
writeFileSync(join(out, 'einkauf.html'), shopping(recipes));
writeFileSync(join(out, 'woche.html'), week(recipes));
mkdirSync(join(out, 'form'));
for (const [name, svg] of pictures) writeFileSync(join(out, 'form', name), svg);
for (const f of MODULES) writeFileSync(join(out, f), readFileSync(join(here, f), 'utf8').replace("'./logik.js'", `'./${versioned('logik.js')}'`).replace("'./naehrwerte.js'", `'./${versioned('naehrwerte.js')}'`));
for (const f of ['style.css', 'logik.js']) copyFileSync(join(here, f), join(out, f));
copyFileSync(join(here, 'node_modules/@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2'), join(out, 'gabarito.woff2'));
console.log(`${recipes.length} Rezepte gebaut`);
