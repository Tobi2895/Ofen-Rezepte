// Zeichnet die Auflaufform von oben. Was drin liegt, ergibt sich aus der Zutatenliste.
// Neue Zutat? Einfach eine Zeile in FOOD ergänzen: [Suchmuster, Anzahl, Zeichenfunktion].

const SAUCE = [
  [/pesto/, '#64802c', '#93ad4d'],
  [/passierte|gehackte tomaten|stückige tomaten/, '#c93a22', '#e0573a'],
  [/kokosmilch|curry/, '#e0a02c', '#f2c25a'],
  [/hoisin|sojasauce/, '#7a3d1c', '#a45a2a'],
  [/tomatenmark/, '#d9793f', '#eda066'],
  [/sahne|schmand|frischkäse/, '#ecd9a8', '#f8ebc8'],
  [/./, '#d6a04a', '#e8bd70'],
];

const pick = (R, list) => list[Math.floor(R() * list.length)];
const line = (d, c, w) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const strip = (c) => (R) => line(`M-15 3q15-${8 + R() * 8} 30 0`, pick(R, c), 8);
const cube = (s, c, e) => () => `<rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="3" fill="${e}"/><rect x="${-s / 2}" y="${-s / 2}" width="${s - 3}" height="${s - 4}" rx="3" fill="${c}"/>`;
const ball = (r, c, h) => () => `<circle r="${r}" fill="${c}"/><circle cx="${-r * 0.3}" cy="${-r * 0.3}" r="${r * 0.4}" fill="${h}"/>`;
const round = (c, e) => () => `<circle r="14" fill="${e}"/><circle r="11.5" fill="${c}"/><g fill="${e}" opacity=".45"><circle cx="-4" cy="-3" r="1.5"/><circle cx="4" cy="-3" r="1.5"/><circle cy="5" r="1.5"/></g>`;
const tube = (l, w) => () => `<rect x="${-l / 2}" y="${-w / 2}" width="${l}" height="${w}" rx="3" fill="#f3cd78"/><path d="M${-l / 2 + 4} ${-w / 5}h${l - 8}M${-l / 2 + 4} ${w / 5}h${l - 8}" stroke="#d9a548" stroke-width="1.5"/><ellipse cx="${l / 2 - 1}" rx="2.5" ry="${w / 2 - 1}" fill="#a86a24"/>`;

const FOOD = [
  [/spaghetti|linguine|nudeln \(/, 34, (R) => line(`M-60 0c20-${20 + R() * 30} 40 ${20 + R() * 30} 60 0s40-${R() * 40} 60 ${R() * 20}`, pick(R, ['#e9bd6c', '#dba650', '#f2cf8a']), 5)],
  [/penne/, 30, tube(34, 12)],
  [/makkaroni/, 32, () => line('M-13 6q13-18 26 0', '#d9a548', 11) + line('M-13 5q13-18 26 0', '#f6d485', 7)],
  [/fusilli/, 28, () => line('M-18 0q4.500-10 9 0t9 0 9 0 9 0', '#d9a548', 9) + line('M-18 -1q4.500-10 9 0t9 0 9 0 9 0', '#f6d485', 5)],
  [/gnocchi/, 28, () => '<ellipse rx="16" ry="11" fill="#e3b862"/><ellipse cy="-1.500" rx="15" ry="9" fill="#fae2a4"/><path d="M-7 -6v9M0 -7v10M7 -6v9" stroke="#e3b862" stroke-width="2" stroke-linecap="round"/>'],
  [/schupfnudeln/, 26, () => '<path d="M-26 0q26-19 52 0-26 19-52 0" fill="#d8993c"/><path d="M-22 -1q22-13 44 0-22 11-44 0" fill="#f6d68c"/>'],
  [/spätzle/, 44, (R) => line(`M-16 0q8-${6 + R() * 10} 15 0t16 ${R() * 6}`, pick(R, ['#f7d777', '#efc658', '#fbe49a']), 8)],
  [/tortellini/, 22, () => '<circle r="11" fill="none" stroke="#dca545" stroke-width="10"/><circle cy="-1" r="11" fill="none" stroke="#f9dc94" stroke-width="7"/><path d="M-9 -11L0 -23 9 -11" fill="#f9dc94"/>'],
  [/maultaschen/, 11, () => '<rect x="-29" y="-21" width="58" height="42" rx="6" fill="#dcb469"/><rect x="-29" y="-22" width="58" height="40" rx="6" fill="#f6deaa"/><rect x="-20" y="-14" width="40" height="24" rx="8" fill="#c6c47c"/>'],
  [/kritharaki/, 110, () => '<ellipse rx="8" ry="3.500" fill="#f8dfa0"/>'],
  [/linsen/, 120, () => '<ellipse rx="6" ry="4.500" fill="#e2773a"/><ellipse cx="-1.500" cy="-1.200" rx="3" ry="2" fill="#f3a268"/>'],
  [/couscous/, 230, ball(3.2, '#eccb78', '#fbe9b4')],
  [/reis\b/, 130, () => '<ellipse rx="6" ry="2.500" fill="#fffaf0"/>'],
  [/kartoffel/, 20, round('#f7dc8c', '#c99a45')],
  [/sauerkraut/, 40, (R) => line(`M-18 0q9-${R() * 18} 18 0t18 0`, pick(R, ['#f5eebd', '#e6dc97']), 3)],
  [/brokkoli/, 12, () => '<path d="M0 4v14" stroke="#9cc06a" stroke-width="9" stroke-linecap="round"/><g fill="#3f7f35"><circle cx="-10" r="10"/><circle cx="10" r="10"/><circle cy="-9" r="12"/></g><g fill="#64a34a"><circle cx="-10" cy="-3" r="5"/><circle cx="8" cy="-3" r="5"/><circle cy="-13" r="6"/></g>'],
  [/blumenkohl/, 12, () => '<path d="M0 4v13" stroke="#cfdda0" stroke-width="9" stroke-linecap="round"/><g fill="#e6dcc0"><circle cx="-10" r="10"/><circle cx="10" r="10"/><circle cy="-9" r="12"/></g><g fill="#fffaf0"><circle cx="-10" cy="-3" r="6"/><circle cx="9" cy="-3" r="6"/><circle cy="-12" r="7"/></g>'],
  [/blattspinat|frischer spinat/, 15, () => '<path d="M-19 0Q0-20 19 0 0 20-19 0" fill="#2f6b34"/><path d="M-22 0h36" stroke="#6fa85a" stroke-width="2"/>'],
  [/champignon|pilze/, 15, () => '<path d="M-17 1Q-17-16 0-16T17 1Q10 5 5 2V14H-5V2Q-10 5-17 1" fill="#a87f58"/><path d="M-13 0Q-13-12 0-12T13 0Q8 2 3 0V11H-3V0Q-8 2-13 0" fill="#f3e4cd"/>'],
  [/grillgemüse|mediterran|italienische art|zucchini/, 11, round('#dfe6a0', '#4d8336')],
  [/grillgemüse|mediterran|italienische art|paprikastreifen|frische paprika/, 13, strip(['#d6301f', '#efa21c', '#5c9a35'])],
  [/karotte|möhre|kürbis/, 14, round('#f59a3c', '#d9731a')],
  [/(?<!kicher)erbsen/, 48, ball(6.5, '#5f9e36', '#93c862')],
  [/kichererbsen/, 26, ball(9, '#dcae62', '#f3d394')],
  [/kidneybohnen|bohnen/, 20, () => '<path d="M-11 -3C-9-12 9-12 11-3S5 9 3 3-3 3-5 6-13 5-11-3" fill="#74202a"/><path d="M-6 -5q6-4 11 0" stroke="#b8525a" stroke-width="2" fill="none" stroke-linecap="round"/>'],
  [/mais/, 26, ball(5.5, '#f4bd1d', '#ffe07a')],
  [/apfel/, 14, cube(16, '#f7efc0', '#c2473a')],
  [/tofu/, 14, cube(20, '#d9a466', '#96602c')],
  [/lachs/, 10, cube(30, '#f49a7b', '#d9694b')],
  [/hähnchen|pute/, 12, cube(26, '#f0d2a2', '#bd8644')],
  [/frühlingszwiebel|\blauch/, 20, () => '<circle r="7" fill="none" stroke="#5f9e36" stroke-width="4"/><circle r="4" fill="none" stroke="#c9e29a" stroke-width="2"/>'],
  [/sesam/, 60, () => '<ellipse rx="3" ry="1.800" fill="#fff0cf"/>'],
  [/halloumi/, 13, cube(24, '#fbeecb', '#c98d3f')],
  [/\beier\b/, 3, () => '<path d="M-40 4Q-46-26-14-32T36-22 38 18 6 36-40 4" fill="#efe6d2"/><path d="M-37 2Q-42-24-13-29T33-20 35 15 5 32-37 2" fill="#fffdf8"/><circle cx="-1" r="14" fill="#f2a01c"/><circle cx="-5" cy="-5" r="4.500" fill="#ffd27a"/>'],
  [/kirschtomaten/, 16, ball(13, '#d23a24', '#f28a6c')],
  [/blauschimmel/, 15, () => '<rect x="-10" y="-9" width="20" height="18" rx="4" fill="#ddd3bd"/><rect x="-10" y="-9" width="18" height="15" rx="4" fill="#fffdf6"/><g fill="#5f86a0"><circle cx="-5" cy="-4" r="2"/><circle cx="2" cy="1" r="2.400"/><circle cx="4" cy="-6" r="1.300"/></g>'],
  [/feta/, 15, cube(18, '#fffdf6', '#ddd3bd')],
  [/mozzarella/, 8, () => '<path d="M-20 2Q-22-16-4-15T19-8 14 13-8 16-20 2" fill="#efe2c4"/><path d="M-17 0Q-18-13-3-12T15-7 10 9-7 12-17 0" fill="#fffdf6"/>'],
  [/gouda|bergkäse|hartkäse|parmesan/, 24, (R) => line(`M-9 0q9-${R() * 9} 18 0`, '#ffcf5a', 4)],
];

function random(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Jede Zutat liegt in drei Schüben (.drop), damit sie beim Öffnen nacheinander hineinfallen kann.
export const sauce = (r) => (SAUCE.find(([re]) => re.test(r.ingredients.join('\n').toLowerCase())) ?? SAUCE.at(-1)).slice(1);

export function dish(r, suffix = '') {
  const R = random(r.slug);
  const [W, H] = [400, 300];
  const text = r.ingredients.join('\n').toLowerCase();
  const [dark, light] = sauce(r);
  const id = r.slug.replace(/[^a-z0-9]/gi, '') + suffix;
  const n = (v) => v.toFixed(1);
  let food = '';
  let drop = 0;
  const cheese = []; // hier bräunt es zuerst
  for (const [re, count, draw] of FOOD) {
    if (!re.test(text)) continue;
    const placed = [];
    const drops = ['', '', ''];
    for (let i = 0; i < count * 1.3; i++) {
      // Von mehreren Zufallspunkten den mit dem meisten Abstand nehmen: gleichmäßig verteilt
      let best, far = -1;
      for (let k = 0; k < 6; k++) {
        const p = [46 + R() * (W - 92), 36 + R() * (H - 72)];
        const d = Math.min(1e6, ...placed.map((q) => (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2));
        if (d > far) [best, far] = [p, d];
      }
      placed.push(best);
      drops[i % 3] += `<g transform="translate(${n(best[0])} ${n(best[1])}) rotate(${Math.floor(R() * 360)})">${draw(R)}</g>`;
    }
    if (/feta|mozzarella|gouda|halloumi|blauschimmel/.test(re.source)) cheese.push(...placed);
    for (const d of drops) food += `<g class="drop" style="--i:${drop++}">${d}</g>`;
  }
  // Bräune für „Backen starten“: Rand und Flecken, über --braun (0 bis 1) eingeblendet
  let brown = '';
  if (suffix === 'rezept') {
    const spots = cheese.length ? cheese : Array.from({ length: 22 }, () => [40 + R() * (W - 80), 30 + R() * (H - 60)]);
    brown = `<g class="brown"><rect width="${W}" height="${H}" fill="url(#b${id})"/>${spots.map(([x, y]) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${Math.floor(R() * 360)})"><ellipse rx="${n(9 + R() * 8)}" ry="${n(6 + R() * 5)}" fill="#b4641c" opacity=".5"/><ellipse cx="2" rx="${n(4 + R() * 4)}" ry="${n(3 + R() * 2)}" fill="#6e330c" opacity=".55"/></g>`).join('')}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" class="dish" viewBox="0 0 ${W} ${H}" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
<defs><radialGradient id="s${id}"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></radialGradient>${brown && `<radialGradient id="b${id}" r=".72"><stop offset=".5" stop-color="#7a3a0e" stop-opacity="0"/><stop offset="1" stop-color="#4a1f06" stop-opacity=".85"/></radialGradient>`}
<clipPath id="c${id}"><rect x="24" y="16" width="${W - 48}" height="${H - 32}" rx="34"/></clipPath></defs>
<rect x="3" y="${H / 2 - 46}" width="${W - 6}" height="92" rx="24" fill="#d9f3f1" fill-opacity=".28" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>
<rect x="14" y="6" width="${W - 28}" height="${H - 12}" rx="44" fill="#d9f3f1" fill-opacity=".45" stroke="#fff" stroke-opacity=".85" stroke-width="2.500"/>
<g clip-path="url(#c${id})"><rect width="${W}" height="${H}" fill="url(#s${id})"/>${food}${brown}</g>
<rect x="24" y="16" width="${W - 48}" height="${H - 32}" rx="34" fill="none" stroke="#5a2a10" stroke-opacity=".3" stroke-width="5"/>
<path d="M34 ${H * 0.45}V54Q34 26 64 26H${W * 0.42}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="5" stroke-linecap="round"/>
</svg>`;
}

/** Leere Form für freie Tage im Wochenplan */
export const emptyDish = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><g fill="#8fb5b3" fill-opacity=".16" stroke="#8fa9a8" stroke-width="6"><rect x="4" y="104" width="392" height="92" rx="24"/><rect x="14" y="6" width="372" height="288" rx="44"/></g><rect x="34" y="26" width="332" height="248" rx="30" fill="none" stroke="#8fa9a8" stroke-opacity=".5" stroke-width="4"/></svg>`;
