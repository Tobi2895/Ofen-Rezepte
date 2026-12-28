// Rechnet Mengen um und fasst Einkaufslisten zusammen.
// Läuft beim Bauen der Seite (build.mjs) und im Browser (app.js, liste.js).

const FRACTIONS = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
const NUM = '(?:\\d+(?:,\\d+)?|[½¼¾⅓⅔])';
const PLURAL = {
  Dose: 'Dosen', Packung: 'Packungen', Becher: 'Becher', Beutel: 'Beutel', Kugel: 'Kugeln', Schale: 'Schalen', Bund: 'Bund', Prise: 'Prisen',
  Zwiebel: 'Zwiebeln', Apfel: 'Äpfel', Knoblauchzehe: 'Knoblauchzehen', Zitrone: 'Zitronen', Knolle: 'Knollen', Tüte: 'Tüten', Stange: 'Stangen', Paprika: 'Paprika', Fladenbrot: 'Fladenbrote',
};
const SINGULAR = Object.fromEntries(Object.entries(PLURAL).map(([one, many]) => [many, one]));
const WHOLE = /^(Prise|Knoblauchzehe)/; // davon gibt es keine halben

export const value = (s) => FRACTIONS[s] ?? Number(s.replace(',', '.'));

/** Zahl so schreiben, wie man sie abmisst: 375, 1½, 2¼ */
export function pretty(n, unit = '') {
  if (/^(g|ml)$/.test(unit) && n >= 20) return String(Math.round(n / 5) * 5);
  if (WHOLE.test(unit)) return String(Math.ceil(n - 0.01));
  const q = Math.max(0.25, Math.round(n * 4) / 4);
  const whole = Math.floor(q);
  return `${whole || ''}${{ 0: '', 0.25: '¼', 0.5: '½', 0.75: '¾' }[q - whole]}`;
}

// Zahl (auch Bereich) mit dem Wort dahinter; Maße wie „1–2 cm“ bleiben außen vor
const AMOUNT = new RegExp(`(?<![\\d°,.])(${NUM})(?:(\\s?[–-]\\s?)(${NUM}))?(\\s(?:kleine\\s|große\\s)?)(?!cm|Min)([A-Za-zÄÖÜäöüß]+)`, 'g');

/** Rechnet alle Mengen in einer Zutat um */
export function scale(text, factor) {
  if (factor === 1) return text;
  return text.replace(AMOUNT, (_, a, dash, b, gap, word) => {
    const one = SINGULAR[word] ?? word;
    const top = value(b ?? a) * factor;
    const amount = b ? `${pretty(value(a) * factor, one)}${dash}${pretty(top, one)}` : pretty(top, one);
    const shown = WHOLE.test(one) ? Math.ceil(top - 0.01) : top;
    return amount + gap + (PLURAL[one] ? (shown > 1 ? PLURAL[one] : one) : word);
  });
}

/** „250 g Champignons (1 Schale)“ → { g: 250, Schale: 1 } */
export function amounts(text) {
  const found = {};
  for (const [, a, , b, , word] of text.matchAll(AMOUNT)) {
    let v = value(b ?? a);
    let unit = SINGULAR[word] ?? word;
    if (unit === 'kg' || unit === 'l') { v *= 1000; unit = unit === 'kg' ? 'g' : 'ml'; }
    if (/^(Zwiebel|Apfel|Zitrone|Paprika|Eier|Fladenbrot)$/.test(unit)) unit = 'Stück';
    found[unit] ??= v;
  }
  return found;
}

// Gleiche Sachen, die in den Rezepten verschieden heißen
const SAME = [
  [/^(schlag)?sahne/i, 'Sahne'], [/eierspätzle/i, 'Frische Eierspätzle'], [/paprikastreifen/i, 'TK-Paprikastreifen'],
  [/tk-(grillgemüse|gemüse mediterran)/i, 'TK-Grillgemüse'], [/tk-blattspinat/i, 'TK-Blattspinat'], [/gemüsebrühe/i, 'Gemüsebrühe-Pulver'],
  [/soja(sauce|soße)/i, 'Sojasoße'],
];
const canon = (name) => SAME.find(([re]) => re.test(name))?.[1] ?? name[0].toUpperCase() + name.slice(1);

/** Macht aus Einkaufsliste und Zutaten eines Rezepts rechenbare Posten */
export function shopItems(shop, ingredients) {
  const items = [];
  for (const { title, items: lines } of shop) {
    for (const raw of lines) {
      const text = raw.replace(/[*_`]/g, '');
      const basic = /falls nicht/i.test(title) || /falls nicht zu hause/i.test(text);
      const clean = text.replace(/\([^)]*\)/g, '').replace(/^Optional:\s*/i, '').trim();
      const parts = clean.split(/,\s+/).map((p) => p.trim()).filter(Boolean);
      if (basic) {
        const names = /falls nicht/i.test(title) ? parts.filter((p) => !/^(getrocknet|gemahlen)$/i.test(p)) : [parts[0]];
        for (const n of names) items.push({ text: raw, name: canon(n), basic: true });
        continue;
      }
      const words = `${parts[0]} ${canon(parts[0])}`.toLowerCase().split(/[\s\-/]+/).filter((w) => w.length > 3 && !/^(frisch|natur|geriebe|portioniert)/.test(w));
      let best = '', score = 0;
      for (const i of ingredients) {
        const low = i.toLowerCase();
        const hits = words.filter((w) => low.includes(w) || low.includes(w.replace(/(en|n|e)$/, ''))).length;
        if (hits > score) [best, score] = [i, hits];
      }
      const pack = /davon/.test(clean) ? undefined : Object.entries(amounts(parts.slice(1).join(', ')))[0];
      const need = amounts(best);
      items.push({
        text: raw, name: canon(parts[0]), need, pack: pack && { n: pack[1], unit: pack[0] },
        optional: /optional/i.test(text) || undefined, have: /vorhanden/i.test(title + text) || undefined,
      });
    }
  }
  return items;
}

/** Ein Posten der Einkaufsliste als Text, für die gebrauchte Menge */
export function buy({ name, need = {}, pack, optional, have }) {
  const extra = [optional && 'optional', have && 'vielleicht noch da'].filter(Boolean);
  let text = name;
  if (pack && need[pack.unit]) {
    const count = Math.max(1, Math.ceil(need[pack.unit] / pack.n - 0.01));
    if (/^(g|ml)$/.test(pack.unit)) {
      const size = pack.n >= 1000 && pack.unit === 'g' ? `${pretty(pack.n / 1000)} kg` : `${pack.n} ${pack.unit}`;
      text += `, ${count > 1 ? `${count} × ` : ''}${size}`;
      if (count * pack.n > need[pack.unit] * 1.02) extra.unshift(`gebraucht: ${pretty(need[pack.unit], pack.unit)} ${pack.unit}`);
    } else {
      const n = count * pack.n; // z. B. Eier im 6er-Pack
      text += `, ${n} ${n > 1 ? PLURAL[pack.unit] ?? pack.unit : pack.unit}`;
      if (pack.n > 1 && n > need[pack.unit]) extra.unshift(`gebraucht: ${pretty(need[pack.unit])}`);
    }
  } else if (need.g || need.ml) text += need.g ? `, ${pretty(need.g, 'g')} g` : `, ${pretty(need.ml, 'ml')} ml`;
  else if (pack) text += `, ${pack.n} ${pack.unit}`;
  return text + (extra.length ? ` (${extra.join(', ')})` : '');
}

const times = (need, f) => Object.fromEntries(Object.entries(need).map(([u, v]) => [u, v * f]));
export const buyScaled = (item, factor) => buy({ ...item, need: times(item.need ?? {}, factor) });

// Regale in der Reihenfolge, in der man meist durch den Laden geht. Tiefkühl zuletzt, damit nichts auftaut.
const SHELVES = [
  ['Brot', /brot|naan|wraps?$|tortillas?$/i],
  ['Tiefkühl', /^tk-|tiefkühl/i],
  ['Konserven', /passierte|gehackte|stückige|kidneybohnen|kichererbsen|bohnen|^mais|kokosmilch|sauerkraut/i],
  ['Soßen und Gewürze', /soße|sauce|sesam|essig|(?<!schupf)öl$|pulver|senf|mark$|pesto|nüsse|kerne/i],
  ['Kühlregal', /frische (gnocchi|eier|gemüsemaul|käse-|tort|nudeln)|gnocchi|spätzle|maultaschen|tortellini|schupfnudeln|sahne|schmand|joghurt|butter|milch|feta|mozzarella|gouda|käse|parmesan|tofu|halloumi|lachs|hähnchen|hack|^eier/i],
  ['Nudeln und Reis', /fusilli|penne|makkaroni|linguine|spaghetti|nudeln|kritharaki|reis|linsen|couscous|bulgur/i],
  ['Obst und Gemüse', /zwiebel|knoblauch|champignon|apfel|zitrone|limette|paprika|tomate|kartoffel|möhre|karotte|zucchini|aubergine|kürbis|lauch|spinat|brokkoli|ingwer|basilikum|petersilie/i],
];
const ORDER = ['Obst und Gemüse', 'Brot', 'Kühlregal', 'Nudeln und Reis', 'Konserven', 'Soßen und Gewürze', 'Sonstiges', 'Tiefkühl'];
export const shelf = (name) => SHELVES.find(([, re]) => re.test(name))?.[0] ?? 'Sonstiges';

/** Gleiche Sachen aus mehreren Rezepten zusammengezählt */
export function combine(chosen) {
  const all = new Map();
  for (const { items, factor, title } of chosen) {
    for (const item of items) {
      const key = item.name.toLowerCase();
      const need = times(item.need ?? {}, factor);
      const old = all.get(key);
      if (!old) { all.set(key, { ...item, key, need, from: [title] }); continue; }
      if (!old.from.includes(title)) old.from.push(title);
      old.basic = old.basic && item.basic;
      old.optional = old.optional && item.optional;
      old.have = old.have && item.have;
      // Nur Einheiten zusammenzählen, die in beiden vorkommen
      if (!Object.keys(old.need).length) old.need = need;
      else if (Object.keys(need).length) old.need = Object.fromEntries(Object.keys(old.need).filter((u) => u in need).map((u) => [u, old.need[u] + need[u]]));
      if (old.pack?.n !== item.pack?.n || old.pack?.unit !== item.pack?.unit) {
        const usable = [old.pack, item.pack].filter((p) => p && /^(g|ml)$/.test(p.unit)).sort((a, b) => a.n - b.n)[0];
        old.pack = usable ?? old.pack ?? item.pack;
      }
    }
  }
  return [...all.values()];
}

/** Mehrere Rezepte zu einer Liste: gleiche Sachen zusammengezählt, nach Regalen sortiert */
export const merge = (chosen) => combine(chosen)
  .map((i) => ({ key: i.key, text: buy(i), basic: !!i.basic, from: i.from, shelf: shelf(i.name) }))
  .sort((a, b) => a.basic - b.basic || ORDER.indexOf(a.shelf) - ORDER.indexOf(b.shelf) || a.text.localeCompare(b.text, 'de'));

// Kurze Nudeln kann man gegeneinander tauschen, sie brauchen gleich viel Wasser
const SWAP = [['fusilli', 'penne', 'makkaroni']];
const same = (a, b) => a === b || SWAP.some((group) => group.includes(a) && group.includes(b));

/** Was von den gekauften Packungen übrig bleibt */
export const leftovers = (chosen) => combine(chosen).flatMap(({ key, name, need, pack, basic, optional }) => {
  if (basic || optional || !pack || !need[pack.unit] || !/^(g|ml|Dose|Packung|Becher|Beutel)$/.test(pack.unit)) return [];
  const left = Math.max(1, Math.ceil(need[pack.unit] / pack.n - 0.01)) * pack.n - need[pack.unit];
  if (left < pack.n * 0.05) return [];
  return [{ key, name, left, share: left / pack.n, unit: pack.unit, text: `${pretty(left, pack.unit)} ${pack.unit} ${name}` }];
});

/** Rezepte, die einen Rest brauchen können (gerechnet für 2 Portionen), die mit der besten Deckung zuerst */
export const usesFor = (rest, recipes, without = []) => recipes.filter((r) => !without.includes(r.slug)).flatMap((r) => {
  const item = r.items.find((i) => !i.basic && same(i.name.toLowerCase(), rest.key));
  const need = item?.need?.[rest.unit];
  if (!need) return [];
  const amount = `${pretty(need, rest.unit)} ${rest.unit}`;
  const enough = rest.left >= need * 0.98;
  return [{
    slug: r.slug, title: r.title, cover: Math.min(1, rest.left / need),
    note: `${enough ? `Rest reicht, braucht ${amount}` : `braucht ${amount}, Rest deckt einen Teil`}${item.name.toLowerCase() === rest.key ? '' : `, statt ${item.name}`}`,
  }];
}).sort((a, b) => b.cover - a.cover);

/** Backzeiten aus den Schritten: wann etwas zu tun ist (stops: [Minute, Schritt]) und ab wann (from) bis wann (to) es fertig ist */
export function bakeTimes(steps) {
  const stops = [];
  let [from, to, total, check] = [0, 0];
  steps.forEach((step, i) => {
    if (!/back/i.test(step) || /vorheizen/i.test(step)) return;
    for (const m of step.replace(/\*/g, '').matchAll(/(insgesamt ca\. |letzten |ab Minute )?(\d+)(?:–(\d+))?(?: Min\.( länger)?)?/gi)) {
      const [all, before = '', a, b = a, longer] = m;
      if (/ab Minute/i.test(before)) check = Number(a);
      else if (!/Min\./.test(all) || longer || /letzten/i.test(before)) continue;
      else if (before) total = [Number(a), Number(b)];
      else {
        from += Number(a);
        to += Number(b);
        const todo = /rühren|misch|verteil|streu|brösel/i.test(step.slice(step.indexOf(all.trim())));
        stops.push([from, todo ? i + 1 : i + 2]); // steht der Handgriff erst im nächsten Schritt?
      }
    }
  });
  if (total) [from, to] = total;
  if (check) from = Math.min(from, check);
  return to ? { stops: stops.filter(([at]) => at < from), from, to } : undefined;
}

// Offene Packungen: Frisches verdirbt, Trockenes und Gefrorenes hält sich
const SPOILS = { Kühlregal: 1, 'Obst und Gemüse': 1, Brot: 1, Konserven: 1, Tiefkühl: 0.3 };
const waste = (chosen) => leftovers(chosen).reduce((n, l) => n + l.share * (SPOILS[shelf(l.name)] ?? 0.15), 0);
export const freshRests = (chosen) => leftovers(chosen).filter((l) => SPOILS[shelf(l.name)] === 1);

// Was sich ähnelt, soll nicht direkt nacheinander kommen
const KINDS = [/spätzle/i, /gnocchi|schupfnudeln/i, /tortellini|maultaschen/i, /penne|fusilli|makkaroni|linguine|spaghetti|nudeln|kritharaki/i, /reis$/i, /kartoffel/i, /linsen/i, /couscous/i];
const names = (r) => r.items.filter((i) => !i.basic).map((i) => i.name);
export const kind = (r) => KINDS.findIndex((re) => names(r).some((n) => re.test(n)));
const BASES = [/tomaten/i, /sahne/i, /kokosmilch/i];
const alike = (a, b) => (kind(a) >= 0 && kind(a) === kind(b) ? 1 : 0) + (BASES.some((re) => [a, b].every((r) => names(r).some((n) => re.test(n)))) ? 0.2 : 0);

/** Wie sehr ein Rezept gerade zurückstehen soll: negativ = beliebt, ab 0.8 = lieber nicht. log: [{ d: '2026-12-28', s: Sterne }] */
export function taste(log = [], now = new Date()) {
  if (!log.length) return 0;
  const stars = log.findLast((e) => e.s)?.s;
  const last = log.map((e) => e.d).sort().at(-1);
  const days = Math.max(0, (now - new Date(`${last}T12:00`)) / 864e5);
  return ({ 1: 2, 2: 0.9, 3: 0, 4: -0.3, 5: -0.6 }[stars] ?? 0) + 2 * Math.max(0, 1 - days / 21);
}

/** Verteilt Rezepte so auf die freien Plätze (slots) der Woche, dass Ähnliches nicht nebeneinander liegt */
export function arrange(week, slots, found) {
  const near = new Map(found.map((a) => [a, new Map([...found, ...week.filter(Boolean)].map((b) => [b, alike(a, b)]))]));
  const row = [...week];
  let best = found, least = Infinity;
  const place = (n, left, sum) => {
    if (sum >= least) return;
    if (n === slots.length || !left.length) { [best, least] = [slots.slice(0, n).map((s) => row[s]), sum]; return; }
    const s = slots[n];
    for (const r of left) {
      row[s] = r;
      // Der Tag danach zählt nur, wenn er schon feststeht. Sonst rechnet ihn der nächste Schritt mit.
      const more = (near.get(r).get(row[s - 1]) ?? 0) + (week[s + 1] ? near.get(r).get(week[s + 1]) : 0);
      place(n + 1, left.filter((x) => x !== r), sum + more);
    }
    row[s] = week[s];
  };
  place(0, found, 0);
  return best;
}

/** Sucht count verschiedene Rezepte, die zusammen mit den festen möglichst wenig übrig lassen. Der Zufall sorgt für Abwechslung. */
export function fillWeek(recipes, fixed, count, without = [], random = Math.random, bias = () => 0) {
  const as = (r) => ({ items: r.items, factor: 1, title: r.title });
  const mood = new Map(recipes.map((r) => [r, random() * 0.8 + bias(r)])); // Laune des Tages, sonst kämen immer dieselben
  // Kommt eine Sorte öfter als jeden zweiten Tag, liegt sie zwangsläufig nebeneinander
  const crowd = (set) => {
    const sorts = [...fixed, ...set].map(kind).filter((k) => k >= 0);
    const most = Math.max(0, ...sorts.map((k) => sorts.filter((x) => x === k).length));
    return Math.max(0, most - Math.ceil((fixed.length + set.length) / 2));
  };
  const cost = (set) => waste([...fixed, ...set.map(as)]) + set.reduce((n, r) => n + mood.get(r), 0) + crowd(set);
  let best, least = Infinity;
  for (let run = 0; run < 3; run++) {
    const pool = recipes.filter((r) => !without.includes(r.slug)).map((r) => [random(), r]).sort((a, b) => a[0] - b[0]).map(([, r]) => r);
    const set = pool.splice(0, count);
    let now = cost(set);
    for (let better = true; better;) {
      better = false;
      for (let i = 0; i < set.length; i++) for (let k = 0; k < pool.length; k++) {
        [set[i], pool[k]] = [pool[k], set[i]];
        const c = cost(set);
        if (c < now - 1e-9) { now = c; better = true; } else [set[i], pool[k]] = [pool[k], set[i]];
      }
    }
    if (now < least) [best, least] = [set, now];
  }
  return best;
}
