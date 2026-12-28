// Schätzt Nährwerte und Preis. Typische Werte pro 100 g, wie sie auf Packungen stehen.
// Preise in Euro pro 100 g, ausgerichtet an Eigenmarken (Stand Dezember 2026).
// Reihenfolge zählt: Der erste Treffer gewinnt. Letzte Spalte: Gramm je Einheit.
import { amounts, combine } from './logik.js';

//  Suchmuster                          kcal  Eiw.  KH    Fett  Euro  Gramm je Einheit
const FOOD = [
  [/schupfnudeln/,                       165, 4.5,  34,   1,    0.36],
  [/spätzle/,                            190, 7,    32,   3.2,  0.36],
  [/gnocchi/,                            160, 4,    34,   0.5,  0.30],
  [/tortellini/,                         265, 11,   37,   8,    0.70],
  [/maultaschen/,                        185, 7,    25,   6,    0.75, { Packung: 330 }],
  [/express-reis/,                       150, 3.3,  31,   1.5,  0.45],
  [/basmatireis|reis \(|langkornreis/,   350, 8,    78,   0.8,  0.30],
  [/spaghetti|linguine|penne|makkaroni|fusilli/, 355, 12.5, 71, 1.5, 0.16],
  [/kritharaki/,                         355, 12.5, 71,   1.5,  0.30],
  [/couscous/,                           355, 12.5, 71,   1.6,  0.35],
  [/linsen/,                             335, 25,   50,   2,    0.45],
  [/kartoffel/,                          75,  1.8,  15,   0.1,  0.30],
  [/fladenbrot/,                         260, 8.5,  52,   1.3,  0.35, { Stück: 500 }],
  [/wraps?\b|tortilla/,                  310, 8.5,  51,   7,    0.40],
  [/räuchertofu/,                        175, 17,   1.5,  11,   0.95],
  [/halloumi/,                           320, 22,   1.5,  25,   1.30],
  [/\beier\b/,                           137, 12.5, 0.5,  9.5,  0.45, { Stück: 55 }],
  [/feta/,                               270, 16,   1,    22.5, 0.85],
  [/mozzarella/,                         240, 18,   1,    18.5, 0.70],
  [/blauschimmel/,                       350, 20,   1,    30,   1.30],
  [/pesto/,                              450, 5,    6,    45,   1.20],
  [/kirschtomaten/,                      20,  1,    3,    0.2,  0.75],
  [/\blauch\b/,                          30,  2,    3.5,  0.3,  0.35, { Stange: 250 }],
  [/hartkäse|parmesan|bergkäse/,         390, 32,   0,    29,   1.60],
  [/gouda/,                              355, 24,   0,    29,   0.75],
  [/frischkäse/,                         250, 6,    4,    23,   0.60, { EL: 25 }],
  [/schmand/,                            240, 2.6,  3.5,  24,   0.40],
  [/sahne/,                              300, 2.4,  3.3,  31,   0.45],
  [/kokosmilch/,                         180, 1.6,  2.5,  18,   0.35, { Dose: 400 }],
  [/passierte/,                          30,  1.4,  5,    0.2,  0.16],
  [/gehackte tomaten/,                   25,  1.2,  4,    0.2,  0.15, { Dose: 400 }],
  [/tomatenmark/,                        90,  4.5,  14,   0.4,  0.60, { EL: 20 }],
  [/kidneybohnen/,                       105, 8,    13,   0.6,  0.28, { Dose: 250 }],
  [/kichererbsen/,                       120, 7,    16,   2.2,  0.30, { Dose: 250 }],
  [/mais\b/,                             85,  3,    15,   1.2,  0.50, { Dose: 140 }],
  [/sauerkraut/,                         20,  1.3,  2,    0.2,  0.20, { Beutel: 500 }],
  [/erbsen/,                             75,  5.5,  10,   0.5,  0.28],
  [/brokkoli/,                           30,  3,    3,    0.3,  0.33],
  [/blumenkohl/,                         23,  2.2,  2.5,  0.2,  0.33],
  [/blattspinat/,                        22,  2.6,  1,    0.4,  0.28],
  [/paprikastreifen/,                    28,  1,    5,    0.3,  0.28],
  [/grillgemüse|tk-gemüse/,              35,  1.5,  5,    0.8,  0.40],
  [/tk-zwiebeln/,                        35,  1.2,  6,    0.2,  0.35, { EL: 12 }],
  [/champignons|pilze/,                  20,  2.5,  1,    0.3,  0.75],
  [/frühlingszwiebel/,                   32,  2,    5,    0.3,  0.70, { Bund: 120 }],
  [/zwiebel/,                            35,  1.2,  6,    0.2,  0.15, { Stück: 100 }],
  [/apfel/,                              52,  0.3,  12,   0.2,  0.30, { Stück: 160 }],
  [/knoblauch(zehe|$)/,                      140, 6,    28,   0.1,  1.00, { Knoblauchzehe: 4 }],
  [/hoisin/,                             220, 2,    50,   1.5,  1.60, { EL: 18 }],
  [/sesamöl/,                            900, 0,    0,    100,  3.00, { TL: 5, EL: 14 }],
  [/öl\b/,                               890, 0,    0,    100,  0.80, { TL: 5, EL: 12 }],
  [/ahornsirup|honig/,                   300, 0,    75,   0,    1.50, { TL: 7 }],
  [/sesam/,                              580, 18,   10,   50,   1.30, { EL: 9 }],
  [/senf/,                               100, 6,    5,    6,    0.40, { TL: 5, EL: 15 }],
  [/soja(sauce|soße)/,                   70,  8,    8,    0,    0.80, { EL: 15 }],
];
// Wasser, Brühe und Gewürze fallen kaum ins Gewicht
const IGNORE = /wasser|brühe|brühpulver|pulver|pfeffer|salz|muskat|zucker|kräuter|thymian|oregano|kreuzkümmel|kümmel|paprika edelsüß|chili|kurkuma/i;

/** Werte pro Portion. unknown: Zutaten, die in der Tabelle fehlen */
export function facts(ingredients, portions = 2) {
  const sum = { kcal: 0, protein: 0, carbs: 0, fat: 0, euro: 0 };
  const unknown = [];
  for (const line of ingredients) {
    if (/^optional/i.test(line) || /\(optional\)/i.test(line)) continue;
    for (const part of line.split(' + ')) {
      const text = part.replace(/\*/g, '');
      const food = FOOD.find(([re]) => re.test(text.toLowerCase()));
      if (!food) { if (!IGNORE.test(text)) unknown.push(text); continue; }
      const found = amounts(text.split(' oder ')[0]);
      const unit = Object.keys(food[6] ?? {}).find((u) => found[u]);
      // Bei Dosen zählt das Abtropfgewicht aus der Tabelle, nicht das Gewicht auf dem Etikett
      const grams = (found.Dose && food[6]?.Dose && found.Dose * food[6].Dose) ?? found.g ?? found.ml ?? (unit && found[unit] * food[6][unit]);
      if (!grams) { unknown.push(text); continue; }
      ['kcal', 'protein', 'carbs', 'fat', 'euro'].forEach((k, i) => { sum[k] += (food[i + 1] * grams) / 100 / portions; });
    }
  }
  return {
    kcal: Math.round(sum.kcal / 10) * 10, protein: Math.round(sum.protein), carbs: Math.round(sum.carbs), fat: Math.round(sum.fat),
    euro: Math.round(sum.euro * 10) / 10, unknown,
  };
}

// Gramm je Packung, wenn die Einkaufsliste nur „1 Packung“ sagt
const PACKS = [[/^tk-zwiebeln/i, 250], [/^tk-pilze/i, 400], [/^tk-/i, 750], [/basmatireis/i, 1000], [/frischkäse/i, 200], [/^knoblauch/i, 50], [/^sesam/i, 100]];

/** Was der Einkauf an der Kasse etwa kostet: ganze Packungen, ohne Vorräte und Optionales */
export const checkout = (chosen) => combine(chosen).filter((i) => !i.basic && !i.optional).reduce((sum, { name, need = {}, pack }) => {
  const food = FOOD.find(([re]) => re.test(name.toLowerCase()));
  if (!food) return sum;
  const usual = PACKS.find(([re]) => re.test(name))?.[1];
  const { n, unit } = pack ?? { n: 1, unit: 'Packung' };
  const each = /^(g|ml)$/.test(unit) ? 1 : food[6]?.[unit] ?? (need.g && need[unit] ? need.g / need[unit] : usual);
  const eaten = need.g ?? need.ml ?? Object.entries(food[6] ?? {}).map(([u, g]) => need[u] * g).find(Boolean);
  if (!each) return sum + ((eaten ?? 0) * food[5]) / 100;
  const count = Math.max(1, Math.ceil((need[unit] ?? (eaten ?? 0) / each) / n - 0.01));
  return sum + (count * n * each * food[5]) / 100;
}, 0);

/** Kosten als Text. chosen: { items, factor, title, euro (pro Portion) } */
export function costText(chosen) {
  const used = chosen.reduce((n, r) => n + r.euro * 2 * r.factor, 0);
  const paid = Math.max(used, checkout(chosen));
  const portions = chosen.reduce((n, r) => n + 2 * r.factor, 0);
  return { paid: `ca. ${Math.round(paid)} €`, note: `Geschätzt für ganze Packungen, ohne Vorräte wie Öl und Gewürze. Davon verbraucht werden etwa ${Math.round(used)} €, das sind ${(used / portions).toFixed(2).replace('.', ',')} € pro Portion.` };
}
