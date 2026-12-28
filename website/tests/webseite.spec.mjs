import { readdirSync, readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { checkout, facts } from '../naehrwerte.js';
import { arrange, bakeTimes, buyScaled, fillWeek, kind, leftovers, merge, scale, shelf, shopItems, taste, usesFor } from '../logik.js';

// Alle Tests lesen den Ordner rezepte/ aus und gelten damit auch für neue Rezepte.
const folder = new URL('../../rezepte/', import.meta.url);
const slugs = readdirSync(folder).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
const url = (slug) => `rezept/${encodeURIComponent(slug)}.html`;

// Jeder Fehler im Browser und jede fehlende Datei lässt den Test scheitern
test.beforeEach(({ page }) => {
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push(e.message));
  page.on('response', (r) => r.status() >= 400 && page.problems.push(`${r.status()} ${r.url()}`));
});
test.afterEach(({ page }) => expect(page.problems, 'Fehler im Browser').toEqual([]));

// Prüft jedes Element einzeln, damit auch Abgeschnittenes auffällt (.show ragt absichtlich hinaus)
const expectFits = async (page) => {
  const outside = await page.evaluate(() => [...document.querySelectorAll('body *')]
    .filter((e) => !e.closest('.show') && !e.closest('svg svg, g, defs'))
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); })
    .map((e) => `${e.tagName} ${e.className?.baseVal ?? e.className}`));
  expect(outside, 'ragen aus dem Bildschirm').toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Seite ist breiter als der Bildschirm').toBe(true);
  expect((await page.locator('.bar').boundingBox()).height, 'Leiste bricht um').toBeLessThan(70);
};
const accessible = async (page) => {
  for (const mode of ['dark', 'light']) {
    await page.evaluate((m) => { document.documentElement.dataset.theme = m; }, mode);
    await page.waitForTimeout(400); // Farbübergänge abwarten
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].target}`), `Barrierefreiheit (${mode})`).toEqual([]);
  }
};

// Am Handy zeigt das Rezept immer nur einen Abschnitt, am PC gibt es die Leiste nicht
const tab = async (page, name) => {
  if (page.viewportSize().width < 832) await page.locator('.tabs').last().getByRole('button', { name }).click();
};

test('Design-Dateien haben eine Version gegen veralteten Zwischenspeicher', async ({ page }) => {
  await page.goto('');
  await expect(page.locator('link[rel=stylesheet]')).toHaveAttribute('href', /style\.css\?v=\w+$/);
  await expect(page.locator('script[src]')).toHaveAttribute('src', /app\.js\?v=\w+$/);
});

const swipe = (page, dx, dy = 0) => page.evaluate(async ([dx, dy]) => {
  const target = document.querySelector('.sheet .scroll h1');
  const fire = (type, i) => target.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, isPrimary: true, pointerId: 7, pointerType: 'touch', clientX: 200 + (dx * i) / 8, clientY: 300 + (dy * i) / 8,
  }));
  fire('pointerdown', 0);
  for (let i = 1; i <= 8; i++) { fire('pointermove', i); await new Promise((r) => setTimeout(r, 16)); }
  fire('pointerup', 8);
}, [dx, dy]);

test('Blättern im offenen Rezept: Wischen, Pfeile und Pfeiltasten', async ({ page, isMobile }) => {
  await page.goto('');
  const list = page.url();
  const names = await page.locator('.card h2').allTextContents();
  const sheet = page.getByRole('dialog');
  const title = sheet.getByRole('heading', { level: 1 });
  const [back, forward] = ['Voriges Rezept', 'Nächstes Rezept'].map((name) => sheet.getByRole('button', { name }));
  await page.locator('.card a').first().click();
  await expect(title).toHaveText(names[0]);
  await page.waitForLoadState('networkidle'); // Nachbarn sind geladen

  if (isMobile) {
    await expect(forward, 'Pfeile nur am PC').toBeHidden();
    await swipe(page, 200); // vor dem ersten Rezept kommt nichts
    await expect(title).toHaveText(names[0]);
    await swipe(page, 0, -200); // Scrollen blättert nicht
    await expect(title).toHaveText(names[0]);
    await swipe(page, -200);
    await expect(title).toHaveText(names[1]);
    await page.waitForLoadState('networkidle');
    await swipe(page, -200);
    await expect(title).toHaveText(names[2]);
    await swipe(page, 200);
  } else {
    await expect(back, 'erstes Rezept hat kein voriges').toBeHidden();
    await forward.click();
    await expect(title).toHaveText(names[1]);
    await page.keyboard.press('ArrowRight');
    await expect(title).toHaveText(names[2]);
    await back.click();
  }
  await expect(title).toHaveText(names[1]);
  await expect(sheet.locator('.leaf')).toHaveCount(1);
  await expectFits(page);
  await expect(page).toHaveTitle(new RegExp(names[1].split(' ')[0]));
  await sheet.getByRole('button', { name: 'Rezept schließen' }).click(); // direkt zur Liste, nicht zum vorigen Rezept
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(list);
  await expect(page.locator('.card a').nth(1)).toBeInViewport();
});

test('Beim Wischen bewegt sich die ganze Karte mit X, die nächste liegt darunter', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Wischen gibt es nur am Handy');
  await page.goto('');
  await page.locator('.card a').first().click();
  await expect(page.locator('.leaf h1')).toBeVisible();
  await page.waitForLoadState('networkidle');
  const x = () => page.locator('.leaf .close').last().evaluate((e) => e.getBoundingClientRect().x);
  const before = await x();
  await page.evaluate(() => {
    const fire = (type, clientX) => document.querySelector('.leaf h1').dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 7, pointerType: 'touch', clientX, clientY: 300 }));
    fire('pointerdown', 300); fire('pointermove', 280); fire('pointermove', 180);
  });
  await expect(page.locator('.leaf')).toHaveCount(2);
  expect(await x()).toBeLessThan(before - 60);
});

test('Blättern folgt der Suche', async ({ page }) => {
  await page.goto('');
  await page.getByLabel('Was hast du da?').fill('feta');
  const names = await page.locator('.card:visible h2').allTextContents();
  await page.locator('.card:visible a').first().click();
  const title = page.getByRole('dialog').getByRole('heading', { level: 1 });
  await expect(title).toHaveText(names[0]);
  for (const name of names.slice(1)) {
    await page.keyboard.press('ArrowRight');
    await expect(title).toHaveText(name);
  }
  await page.keyboard.press('ArrowRight'); // Ende der gefilterten Liste
  await expect(title).toHaveText(names.at(-1));
});

test('Schnelles Blättern mit Animation überspringt kein Rezept', async ({ browser, baseURL, isMobile }) => {
  test.skip(isMobile, 'Pfeiltasten gibt es nur am PC');
  const page = await browser.newPage({ baseURL, reducedMotion: 'no-preference' });
  await page.goto('');
  const names = await page.locator('.card h2').allTextContents();
  await page.locator('.card a').first().click();
  const sheet = page.locator('.sheet');
  await expect(sheet).toHaveAttribute('aria-label', names[0]);
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(sheet).toHaveAttribute('aria-label', names[3]);
  await page.close();
});

test('Beim Blättern fallen die Zutaten in die Form wie beim Öffnen', async ({ browser, baseURL, isMobile }) => {
  const page = await browser.newPage({ baseURL, isMobile, hasTouch: isMobile, reducedMotion: 'no-preference' });
  await page.goto('');
  const names = await page.locator('.card h2').allTextContents();
  await page.locator('.card a').first().click();
  await expect(page.locator('.sheet')).toHaveAttribute('aria-label', names[0]);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => {
    window.started = [];
    document.addEventListener('animationstart', (e) => window.started.push([e.animationName, e.target.closest('.leaf')?.querySelector('h1').textContent]));
  });
  if (isMobile) await swipe(page, -200);
  else await page.keyboard.press('ArrowRight');
  await expect(page.locator('.sheet')).toHaveAttribute('aria-label', names[1]);
  for (const name of ['fallen', 'auftauchen']) {
    await expect.poll(() => page.evaluate(([n, t]) => window.started.some(([a, b]) => a === n && b === t), [name, names[1]]), name).toBe(true);
  }
  await expect.poll(() => page.evaluate(() => document.querySelector('.leaf').getAnimations({ subtree: true }).filter((a) => a.playState !== 'finished').length), 'alles kommt zur Ruhe').toBe(0);
  await page.close();
});

test('X ist beim Öffnen und Blättern nicht markiert, per Tab aber schon', async ({ page, isMobile }) => {
  await page.goto('');
  const sheet = page.getByRole('dialog');
  const outline = () => sheet.locator('.close').last().evaluate((e) => getComputedStyle(e).outlineStyle);
  await page.locator('.card a').first().focus();
  await page.keyboard.press('Enter'); // Tastatur: hier malt jeder Browser den Rahmen
  await expect(sheet).toBeFocused();
  expect(await outline()).toBe('none');
  await page.waitForLoadState('networkidle');
  const name = await sheet.getAttribute('aria-label');
  await page.keyboard.press('ArrowRight');
  await expect(sheet).not.toHaveAttribute('aria-label', name);
  await expect(sheet).toBeFocused();
  expect(await outline()).toBe('none');
  if (isMobile) return; // Safari am iPhone springt mit Tab nicht auf Knöpfe
  await page.keyboard.press('Tab');
  await expect(sheet.locator('.close')).toBeFocused();
  expect(await outline()).toBe('solid');
});

test('X ist auch in der Auswahl im Wochenplan nicht markiert', async ({ page }) => {
  await page.goto('woche.html');
  await page.locator('.days button').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.picker')).toBeFocused();
  for (const s of ['.picker', '.picker .close']) await expect(page.locator(s)).toHaveCSS('outline-style', 'none');
});

test('Karte nach unten wegwischen schließt, kurz ziehen und Scrollen nicht', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Wischen gibt es nur am Handy');
  await page.goto('');
  const start = page.url();
  const sheet = page.getByRole('dialog');
  const pull = (dy, dx = 0) => page.evaluate(async ([dy, dx]) => {
    const target = document.querySelector('.sheet .scroll h1');
    const fire = (type, i) => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      const at = [{ clientX: 150 + (dx * i) / 8, clientY: 200 + (dy * i) / 8 }];
      Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : at });
      target.dispatchEvent(e);
      return e.defaultPrevented;
    };
    fire('touchstart', 0);
    let held = false;
    for (let i = 1; i <= 8; i++) { held = fire('touchmove', i); await new Promise((r) => setTimeout(r, 30)); }
    fire('touchend', 8);
    return held;
  }, [dy, dx]);
  await page.locator('.card a').first().click();
  await expect(sheet).toBeVisible();
  expect(await pull(30), 'hält das Scrollen an').toBe(true);
  await expect(page.locator('.leaf')).toHaveCSS('transform', 'none');
  await expect(sheet, 'zu kurz').toBeVisible();
  expect(await pull(-200), 'nach oben scrollt der Browser').toBe(false);
  expect(await pull(40, 200), 'seitlich wird geblättert').toBe(false);
  await page.locator('.scroll').evaluate((e) => { e.scrollTop = 200; });
  expect(await pull(250), 'mitten im Rezept wird gescrollt').toBe(false);
  await page.locator('.scroll').evaluate((e) => { e.scrollTop = 0; });
  await pull(250);
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(start);
  await page.locator('.card a').nth(1).click(); // danach liegt die Karte wieder an ihrem Platz
  await expect(sheet).toBeVisible();
  await expect(page.locator('.leaf')).toHaveCSS('transform', 'none');
});

test('Backzeiten werden aus den Schritten gelesen', () => {
  expect(bakeTimes(['Ofen auf 200 °C vorheizen.', '3 Min. in der Mikrowelle anwärmen.', '**15 Min.** backen, dann umrühren.', 'Weitere 10 Min. backen, Käse verteilen, noch 5–10 Min. backen. Für festes Eigelb 3–4 Min. länger.']))
    .toEqual({ stops: [[15, 3], [25, 4]], from: 30, to: 35 });
  expect(bakeTimes(['10 Min. backen, bis er Farbe bekommt.', 'Umrühren.', 'Weiterbacken und ab Minute 22 probieren, insgesamt ca. 25–30 Min.'])).toEqual({ stops: [[10, 2]], from: 22, to: 30 });
  for (const slug of slugs) { // muss zur Angabe „Min. im Ofen“ oben im Rezept passen
    const md = readFileSync(new URL(`${slug}.md`, folder), 'utf8');
    const said = md.match(/(\d+) Min\. im Ofen/)?.[1];
    const steps = md.split(/\*\*Schritte\*\*|#+ Schritte/)[1]?.split(/\n#/)[0].split('\n').filter((l) => /^\d+\. /.test(l)).map((l) => l.replace(/^\d+\. /, ''));
    if (said && steps?.length) expect(Math.abs(bakeTimes(steps).to - Number(said)), slug).toBeLessThanOrEqual(3);
  }
});

test('Backen starten: Restzeit, Handgriff, Bräune und Ende', async ({ page }) => {
  await page.goto(url('brokkoli-kaese-makkaroni'));
  const oven = page.locator('.oven');
  const brown = () => page.locator('.top .brown').evaluate((e) => Number(getComputedStyle(e).opacity));
  const later = (min) => page.evaluate((m) => {
    const b = JSON.parse(localStorage.getItem('backen'));
    localStorage.setItem('backen', JSON.stringify({ ...b, start: b.start - m * 60000 }));
  }, min);
  await expect(oven).toBeHidden();
  expect(await brown()).toBe(0);
  await page.getByRole('button', { name: 'Backen starten' }).click();
  await expect(oven).toContainText(/1[45]:\d\d bis zum nächsten Handgriff \(Schritt 4\)/);
  await expectFits(page);
  await accessible(page);
  await later(15.5);
  await page.reload(); // läuft nach dem Neuladen weiter
  await expect(oven).toContainText('Schritt 4 ist jetzt dran');
  await later(16);
  await expect(oven).toContainText('Jetzt schon prüfen');
  await later(5);
  await expect(oven).toContainText('Raus aus dem Ofen');
  await expect.poll(brown).toBeGreaterThan(0.9);
  await page.getByRole('button', { name: 'Beenden' }).click();
  await expect(oven).toBeHidden();
  await expect.poll(brown).toBe(0);
});

test('Freie Tage füllen lässt Gewähltes stehen und mischt neu', async ({ page }) => {
  await page.goto('woche.html');
  await page.getByRole('button', { name: 'Rezept für Mittwoch wählen' }).click();
  await page.locator('.options').getByRole('button', { name: /^Chili-Nudeln/ }).click();
  await page.getByRole('button', { name: 'Freie Tage füllen' }).click();
  await expect(page.locator('.day.free')).toHaveCount(0);
  await expect(page.locator('.day').nth(2)).toContainText('Chili-Nudeln');
  await expect(page.locator('.fill .said')).toContainText('6 Tage gefüllt');
  const names = () => page.locator('.day .dish-name a').allTextContents();
  const before = await names();
  expect(new Set(before).size, 'kein Gericht doppelt').toBe(7);
  await page.getByRole('button', { name: 'Andere Vorschläge' }).click();
  await expect.poll(async () => (await names()).join()).not.toBe(before.join());
  expect((await names())[2]).toContain('Chili-Nudeln');
  await expect(page.locator('.day.today')).toHaveCount(1);
  expect(await page.locator('.day img').evaluateAll((all) => all.every((i) => i.complete && i.naturalWidth)), 'Bilder geladen').toBe(true);
  await expectFits(page);
  await accessible(page);
  await page.getByRole('button', { name: 'Woche leeren' }).click();
  await expect(page.locator('.day.free')).toHaveCount(7);
  await expectFits(page);
});

test('Wochenvorschlag hält sich an Tage, Zeit und Abwechslung', async ({ page }) => {
  await page.goto('woche.html');
  await page.locator('.wdays label').nth(5).click();
  await page.locator('.wdays label').nth(6).click();
  await page.locator('.wtime label').nth(2).click(); // 35 Min.
  await page.getByRole('button', { name: 'Freie Tage füllen' }).click();
  for (let i = 0; i < 4; i++) {
    await expect(page.locator('.day.free')).toHaveCount(2);
    const { data, plan } = await page.evaluate(() => ({ data: JSON.parse(document.getElementById('daten').textContent), plan: JSON.parse(localStorage.getItem('wochenplan')) }));
    expect(Object.keys(plan).sort()).toEqual(['di', 'do', 'fr', 'mi', 'mo']);
    const week = ['mo', 'di', 'mi', 'do', 'fr'].map((d) => data.find((r) => r.slug === plan[d].slug));
    for (const r of week) expect(r.quick, r.slug).toBeLessThanOrEqual(35);
    week.slice(1).forEach((r, n) => expect(kind(r), `${week[n].slug} vor ${r.slug}`).not.toBe(kind(week[n])));
    await page.getByRole('button', { name: 'Andere Vorschläge' }).click();
  }
  await page.reload(); // Wünsche und Vorschläge bleiben gemerkt
  await expect(page.getByRole('button', { name: 'Andere Vorschläge' })).toBeEnabled();
  await expect(page.getByRole('checkbox', { name: 'Samstag' })).not.toBeChecked();
  await page.getByRole('button', { name: 'Woche leeren' }).click();
  for (const d of [5, 6]) await page.locator('.wdays label').nth(d).click();
  await page.evaluate(() => { // nur drei Rezepte sind noch frei, der Rest steht schon auf der Einkaufsliste
    const all = JSON.parse(document.getElementById('daten').textContent);
    localStorage.setItem('auswahl', JSON.stringify(Object.fromEntries(all.slice(3).map((r) => [r.slug, 2]))));
  });
  await page.getByRole('button', { name: 'Freie Tage füllen' }).click();
  await expect(page.locator('.fill .said')).toContainText(/frei\. Erlaube mehr Zeit/);
  await expectFits(page);
  await accessible(page);
});

test('Ähnliches wird auseinandergezogen, auch neben festen Tagen', () => {
  const r = (slug, name) => ({ slug, items: [{ name }] });
  const [a, b, c, d] = [r('a', 'Penne'), r('b', 'Fusilli'), r('c', 'Couscous'), r('d', 'Linguine')];
  expect(arrange([undefined, undefined, undefined], [0, 1, 2], [a, b, c])[1]).toBe(c);
  expect(arrange([d, undefined, undefined], [1, 2], [a, c])).toEqual([c, a]);
  expect(arrange([undefined, undefined, d], [0, 1], [c, a])).toEqual([a, c]);
});

test('Kosten rechnen mit ganzen Packungen', async ({ page }) => {
  const item = (line, need) => shopItems([{ title: '', items: [line] }], [need]);
  const pay = (line, need, factor = 1) => Math.round(checkout([{ items: item(line, need), factor, title: '' }]) * 100) / 100;
  expect(pay('Penne, 500 g', '250 g Penne (½ Packung)')).toBe(0.8);
  expect(pay('Penne, 500 g', '250 g Penne (½ Packung)', 2)).toBe(0.8);
  expect(pay('Feta, 200 g', '200 g Feta (1 Packung)', 1.5)).toBe(3.4);
  expect(pay('Kidneybohnen, 1 Dose', '1 Dose Kidneybohnen (400 g), abgespült')).toBe(0.7);
  expect(pay('TK-Brokkoli, 1 Packung', '300 g TK-Brokkoli')).toBeCloseTo(2.48, 1);
  expect(pay('Optional: Zitrone, 1 Stück', 'Optional: ½ Zitrone')).toBe(0);
  await page.goto('woche.html');
  await expect(page.locator('.cost')).toBeHidden();
  await page.getByRole('button', { name: 'Freie Tage füllen' }).click();
  const euro = async () => Number((await page.locator('.cost b').textContent()).match(/\d+/)[0]);
  const two = await euro();
  expect(two).toBeGreaterThan(15);
  expect(two).toBeLessThan(80);
  for (let i = 0; i < 7; i++) await page.locator('.day').nth(i).locator('.portions label').last().click();
  expect(await euro()).toBeGreaterThan(two);
  const sum = await page.locator('.cost b').textContent();
  await page.getByRole('link', { name: 'Zur Einkaufsliste' }).click();
  await expect(page.locator('.result .cost')).toContainText(`Zusammen ${sum}`);
  await expectFits(page);
  await accessible(page);
});

test('Wochenvorschlag bevorzugt Rezepte, die Packungen aufbrauchen', () => {
  const r = (slug, need) => ({ slug, title: slug, items: shopItems([{ title: '', items: ['Schmand, 200 g'] }], [`${need} g Schmand`]) });
  const all = [r('a', 100), r('b', 100), r('c', 110), r('d', 110)];
  expect(fillWeek(all, [], 2, [], () => 0).map((x) => x.slug).sort()).toEqual(['a', 'b']);
});

test('Leiste im Rezept schaltet zwischen Zutaten, Schritten und Einkaufen um', async ({ page, isMobile }) => {
  test.slow(); // mehrere Prüfungen auf Barrierefreiheit, in Safari auf GitHub dauert das
  await page.goto('');
  await page.locator('.card a').first().click();
  const see = (q) => page.locator(`.leaf ${q}`);
  await expect(see('.ingredients')).toBeVisible();
  if (!isMobile) {
    await expect(see('.tabs')).toBeHidden();
    for (const q of ['.steps', '.shop', '.cooked']) await expect(see(q)).toBeVisible();
    return;
  }
  await expect(see('.steps')).toBeHidden();
  for (const [name, shown, hidden] of [['Schritte', '.steps', '.ingredients'], ['Einkaufen', '.shop', '.steps'], ['Zutaten', '.ingredients', '.shop']]) {
    await expect(see('.tabs')).toBeInViewport({ ratio: 1 });
    await see('.tabs').getByRole('button', { name }).click();
    await expect(see(shown)).toBeInViewport();
    await expect(see(hidden)).toBeHidden();
    await expect.poll(async () => (await see(shown).boundingBox()).y, 'Abschnitt beginnt oben').toBeLessThan(180);
    expect((await see(shown).locator('h2').boundingBox()).y, 'nicht vom X verdeckt').toBeGreaterThan((await see('.close').boundingBox()).y + 40);
    await expectFits(page);
    await accessible(page);
  }
});

test('Gekocht: Sterne und Notiz speichern, kopieren und löschen', async ({ page }) => {
  test.slow(); // mehrere Prüfungen auf Barrierefreiheit, in Safari auf GitHub dauert das
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.copied = t; } } }));
  await page.goto('');
  await expect(page.locator('.log')).toBeHidden();
  const name = await page.locator('.card h2').first().textContent();
  await page.locator('.card a').first().click();
  await tab(page, 'Schritte');
  const box = page.locator('.leaf .cooked');
  await expect(box.locator('.send')).toBeHidden();
  await box.locator('.stars label').nth(3).click();
  await box.locator('textarea').fill('5 Min. länger');
  await page.keyboard.press('ArrowRight'); // blättert beim Schreiben nicht weiter
  await expect(page.locator('.sheet')).toHaveAttribute('aria-label', name);
  await box.getByRole('button', { name: 'Als gekocht speichern' }).click();
  await expect(box.locator('.past li')).toHaveCount(1);
  await expect(box.locator('.past')).toContainText('★ 4 von 5');
  await expect(box.locator('.past')).toContainText('5 Min. länger');
  await expect(box.locator('textarea')).toHaveValue('');
  await expectFits(page);
  await accessible(page);
  await page.getByRole('button', { name: 'Rezept schließen' }).click();
  await expect(page.locator('.sheet')).toBeHidden();
  await expect(page.locator('.card .was').first()).toContainText('★ 4 von 5, zuletzt am');
  await page.locator('.log').getByRole('button', { name: '1 neue Rückmeldung kopieren' }).click();
  await expect(page.locator('.log .told')).toContainText('1 kopiert');
  const copied = await page.evaluate(() => window.copied);
  expect(copied).toContain(name);
  expect(copied).toMatch(/2 Portionen\): 4 von 5 Sternen\. 5 Min\. länger$/);
  await accessible(page);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Alle nochmal kopieren' })).toBeVisible();
  await page.locator('.card a').first().click();
  await tab(page, 'Schritte');
  await box.getByRole('button', { name: /löschen/ }).click();
  await expect(box.locator('.past li')).toHaveCount(0);
  await page.getByRole('button', { name: 'Rezept schließen' }).click();
  await expect(page.locator('.log')).toBeHidden();
  await expect(page.locator('.card .was').first()).toBeHidden();
});

test('Beliebtes kommt eher dran, gerade Gekochtes und Schlechtes nicht', () => {
  const now = new Date('2026-12-28T18:00');
  expect(taste([], now)).toBe(0);
  expect(taste([{ d: '2026-11-01', s: 5 }], now)).toBeLessThan(0);
  expect(taste([{ d: '2026-12-27', s: 5 }], now)).toBeGreaterThan(0.8);
  expect(taste([{ d: '2026-11-01', s: 2 }], now)).toBeGreaterThan(0.8);
  const r = (slug) => ({ slug, title: slug, items: [] });
  expect(fillWeek([r('a'), r('b'), r('c')], [], 1, [], () => 0.5, (x) => (x.slug === 'b' ? -0.6 : 0))[0].slug).toBe('b');
});

test('Mengen werden richtig umgerechnet', () => {
  for (const [from, factor, to] of [
    ['250 g Penne (½ Packung)', 1.5, '375 g Penne (¾ Packung)'],
    ['1 Dose Kidneybohnen (400 g), abgespült', 2, '2 Dosen Kidneybohnen (800 g), abgespült'],
    ['1 Zwiebel, fein gewürfelt', 1.5, '1½ Zwiebeln, fein gewürfelt'],
    ['2–3 EL Sesam', 2, '4–6 EL Sesam'],
    ['1,5 EL Sojasauce', 2, '3 EL Sojasauce'],
    ['Pfeffer, 1 Prise Muskat', 1.5, 'Pfeffer, 2 Prisen Muskat'],
    ['300 ml Wasser + 1 TL Pulver', 1.5, '450 ml Wasser + 1½ TL Pulver'],
    ['Pfeffer', 2, 'Pfeffer'],
  ]) expect(scale(from, factor)).toBe(to);
});

test('Einkaufsliste zählt zusammen und rundet auf ganze Packungen auf', () => {
  const recipe = (shop, ingredients) => shopItems([{ title: '', items: shop }], ingredients);
  const a = recipe(['Schmand, 200 g', 'Schlagsahne, 200 g'], ['100 g Schmand (½ Becher)', '200 g Sahne (1 Becher)']);
  const b = recipe(['Schmand, 200 g', 'Zwiebel, 1 Stück'], ['200 g Schmand (1 Becher)', '1 Zwiebel']);
  expect(buyScaled(a[1], 1.5)).toBe('Sahne, 2 × 200 g (gebraucht: 300 g)');
  expect(merge([{ items: a, factor: 1, title: 'A' }, { items: b, factor: 2, title: 'B' }]).map((i) => i.text))
    .toEqual(['Zwiebel, 2 Stück', 'Sahne, 200 g', 'Schmand, 3 × 200 g (gebraucht: 500 g)']); // nach Regalen
});

test('Regale und Reste stimmen', () => {
  for (const [name, where] of [['TK-Erbsen', 'Tiefkühl'], ['Zwiebel', 'Obst und Gemüse'], ['Passierte Tomaten', 'Konserven'], ['Frische Gnocchi', 'Kühlregal'],
    ['Basmatireis', 'Nudeln und Reis'], ['Schupfnudeln', 'Kühlregal'], ['Paprika', 'Obst und Gemüse'], ['Sojasoße', 'Soßen und Gewürze']]) expect(shelf(name), name).toBe(where);
  const recipe = (slug, shop, ingredients) => ({ slug, title: slug, items: shopItems([{ title: '', items: shop }], ingredients) });
  const a = recipe('a', ['Fusilli, 500 g', 'Schmand, 200 g', 'Zwiebel, 1 Stück'], ['250 g Fusilli', '100 g Schmand', '½ Zwiebel']);
  const b = recipe('b', ['Penne, 500 g', 'Schmand, 200 g'], ['250 g Penne', '200 g Schmand']);
  const rests = leftovers([{ items: a.items, factor: 1, title: 'a' }]);
  expect(rests.map((r) => r.text)).toEqual(['250 g Fusilli', '100 g Schmand']);
  expect(usesFor(rests[0], [a, b], ['a'])).toMatchObject([{ slug: 'b', cover: 1, note: 'Rest reicht, braucht 250 g, statt Penne' }]);
  expect(usesFor(rests[1], [a, b], ['a'])).toMatchObject([{ slug: 'b', cover: 0.5, note: 'braucht 200 g, Rest deckt einen Teil' }]);
  expect(leftovers([{ items: a.items, factor: 2, title: 'a' }]), 'ganze Packungen lassen nichts übrig').toEqual([]);
});

test('Nährwerte und Eier-Packungen werden richtig gerechnet', () => {
  const f = facts(['250 g Penne (½ Packung)', '1 EL Olivenöl', '300 ml Wasser + 1 TL Gemüsebrühe-Pulver', 'Optional: 50 g Parmesan']);
  expect(f).toMatchObject({ kcal: 500, protein: 16, unknown: [] }); // (888 + 107) / 2
  expect(facts(['200 g Einhornfleisch']).unknown).toEqual(['200 g Einhornfleisch']);
  const [eggs] = shopItems([{ title: '', items: ['Eier, 6 Stück'] }], ['4 Eier (Größe M)']);
  expect([1, 1.5, 2].map((x) => buyScaled(eggs, x))).toEqual(['Eier, 6 Stück (gebraucht: 4)', 'Eier, 6 Stück', 'Eier, 12 Stück (gebraucht: 8)']);
});

test('Wochenplan füllt die Einkaufsliste', async ({ page }) => {
  await page.goto('woche.html');
  await expect(page.locator('.day')).toHaveCount(7);
  await page.getByRole('button', { name: 'Rezept für Montag wählen' }).click();
  const picker = page.getByRole('dialog', { name: 'Rezept für Montag' });
  await expect(picker).toBeVisible();
  await expect(picker.locator('.options li')).toHaveCount(slugs.length);
  await accessible(page);
  await picker.getByRole('button', { name: /^Schupfnudeln/ }).click();
  await expect(picker).toBeHidden();
  await expect(page.locator('.day').first()).toContainText('Schupfnudeln mit Sauerkraut');
  // Der Schmand-Rest vom Montag bringt die Chili-Nudeln nach oben
  await page.getByRole('button', { name: 'Rezept für Mittwoch wählen' }).click();
  await expect(page.locator('.options li').first()).toContainText('Verwertet 100 g Schmand');
  await page.locator('.options').getByRole('button', { name: /^Chili-Nudeln/ }).click();
  await page.locator('.day').nth(2).locator('.portions label').last().click();
  await expectFits(page);
  await accessible(page);
  await page.reload();
  await expect(page.locator('.day').nth(2)).toContainText('Chili-Nudeln');
  await expect(page.locator('.cart b')).toHaveText('2');
  await page.getByRole('link', { name: 'Zur Einkaufsliste' }).click();
  await expect(page.locator('.chosen li')).toHaveCount(2);
  await expect(page.locator('.chosen')).toContainText('Wochenplan, Mittwoch');
  await expect(page.locator('.buy')).toContainText('Schmand, 3 × 200 g (gebraucht: 500 g)');
  await expect(page.locator('.buy h3').first()).toHaveText('Obst und Gemüse');
  await expect(page.locator('.buy h3').last()).toHaveText('Tiefkühl');
  await expectFits(page);
  await page.getByRole('button', { name: 'Liste und Wochenplan leeren' }).click();
  await expect(page.locator('.nothing')).toBeVisible();
});

test('Aus dem Rezept einplanen, ohne doppelt einzukaufen', async ({ page }) => {
  await page.goto(url('gnocchi-ratatouille-feta'));
  await tab(page, 'Einkaufen');
  await page.locator('.collect').click();
  await page.getByLabel('Im Wochenplan').selectOption('fr');
  await expect(page.locator('.collect')).toHaveText('Über den Wochenplan auf der Liste');
  await page.locator('.portions label').nth(1).click();
  await page.goto('einkauf.html');
  await expect(page.locator('.chosen li')).toHaveCount(1);
  await expect(page.locator('.buy')).toContainText('Feta, 2 × 200 g (gebraucht: 300 g)');
  await page.goto(url('kritharaki-griechisch-feta'));
  await expect(page.locator('.plan-day')).toContainText('Freitag (ersetzt Gnocchi-Ratatouille mit Feta)');
});

test('Reste verwerten: Vorschlag öffnet das Rezept und kommt auf die Liste', async ({ page }) => {
  await page.goto('');
  await page.getByLabel('Was hast du da?').fill('schupfnudeln');
  await page.locator('.card:visible a').click();
  const sheet = page.locator('.sheet');
  await expect(sheet.locator('.rest')).toContainText('100 g Schmand übrig');
  await expectFits(page);
  await tab(page, 'Einkaufen');
  await sheet.locator('.rest a:visible', { hasText: 'Burrito-Reis' }).click();
  await expect(sheet).toHaveAttribute('aria-label', /Burrito-Reis/);
  await expect(sheet).toBeVisible();
  await page.goto('einkauf.html');
  await page.getByRole('button', { name: /^Schupfnudeln/ }).click();
  await page.getByRole('button', { name: /^Burrito-Reis.* zur Liste$/ }).click();
  await expect(page.locator('.chosen li')).toHaveCount(2);
  // Haken gilt nur für die Menge, die beim Abhaken dastand
  await page.locator('.buy li', { hasText: 'Schmand' }).locator('input').check();
  await page.locator('.chosen .portions label').last().click();
  await expect(page.locator('.buy li', { hasText: 'Schmand' }).locator('input')).not.toBeChecked();
});

test('Portionen und Schnell-Variante ändern Zutaten, Schritte und Einkaufsliste', async ({ page }) => {
  await page.goto(url('kritharaki-griechisch-feta'));
  const water = page.locator('.ingredients li:visible', { hasText: 'Wasser' });
  await expect(water).toHaveText('400 ml Wasser + 1 TL Gemüsebrühe-Pulver');
  await page.locator('.portions label').last().click();
  await expect(water).toHaveText('800 ml Wasser + 2 TL Gemüsebrühe-Pulver');
  await expect(page.locator('.shop')).toContainText('Feta, 2 × 200 g');
  await expect(page.locator('.ingredients .bigger')).toBeVisible();
  await page.locator('.variant label').last().click();
  await expect(water).toContainText('700 ml Wasser, kochend');
  await tab(page, 'Schritte');
  await expect(page.locator('.steps li:visible').nth(3)).toContainText('12 Min.');
  await tab(page, 'Zutaten');
  await page.locator('.portions label').first().click();
  await page.locator('.variant label').first().click();
  await expect(water).toHaveText('400 ml Wasser + 1 TL Gemüsebrühe-Pulver');
  await expectFits(page);
});

test('Gemeinsame Einkaufsliste aus mehreren Rezepten', async ({ page }) => {
  await page.goto('');
  await page.getByLabel('Was hast du da?').fill('kritharaki');
  await page.locator('.card:visible a').click();
  const sheet = page.getByRole('dialog');
  await sheet.locator('.portions label').last().click();
  await tab(page, 'Einkaufen');
  await sheet.locator('.collect').click();
  await expect(sheet.locator('.collect')).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('.close').click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('.cart b')).toHaveText('1');
  await page.locator('.cart').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Einkaufsliste' })).toBeVisible();
  await page.getByText('Rezept hinzufügen').click();
  await page.getByRole('button', { name: 'Gnocchi-Ratatouille mit Feta' }).click();
  const feta = page.locator('.buy li', { hasText: 'Feta, 3 × 200 g' }); // 4 + 2 Portionen
  await expect(feta).toContainText('Griechische Kritharaki mit Feta, Gnocchi-Ratatouille mit Feta'.split(', ')[0]);
  await expect(feta).toContainText('Gnocchi-Ratatouille');
  await expect(page.locator('.basics')).toContainText('Olivenöl');
  await feta.locator('input').check();
  await expectFits(page);
  await accessible(page);
  await page.reload();
  await expect(feta.locator('input')).toBeChecked();
  await page.getByRole('button', { name: 'Gnocchi-Ratatouille mit Feta entfernen' }).click();
  await expect(page.locator('.buy')).toContainText('Feta, 2 × 200 g');
  await page.getByRole('button', { name: 'Liste leeren' }).click();
  await expect(page.locator('.nothing')).toBeVisible();
  await expect(page.locator('.cart b')).toBeHidden();
});

test('Reste-Suche sortiert nach Treffern', async ({ page }) => {
  await page.goto('');
  const search = page.getByLabel('Was hast du da?');
  await search.fill('Feta, Tomaten, Kritharaki');
  await expect(page.locator('.card:visible h2').first()).toHaveText('Griechische Kritharaki mit Feta');
  await expect(page.locator('.card:visible .hits').first()).toHaveText('3 von 3: Feta, Tomaten, Kritharaki');
  await expect(page.locator('.count')).toContainText('meiste Treffer zuerst');
  await search.fill('Tomaten'); // Tomatenmark zählt nicht
  await expect(page.locator(`.card a[href$="${url('pilzrahm-spaetzle-champignons')}"]`)).toBeHidden();
});

test('Überrasch mich hält sich an Suche und Zeit', async ({ page }) => {
  await page.goto('');
  await page.getByText('Bis 30 Min.').click();
  const names = await page.locator('.card:visible h2').allTextContents();
  const seen = [];
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Überrasch mich' }).click();
    const sheet = page.locator('.sheet');
    await expect(sheet).toBeVisible();
    seen.push(await sheet.locator('h1').textContent());
    await sheet.locator('.close').click();
    await expect(sheet).toBeHidden();
  }
  for (const n of seen) expect(names).toContain(n);
  expect(seen[0], 'nicht zweimal dasselbe').not.toBe(seen[1]);
});

test('README listet jedes Rezept', () => {
  const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8');
  expect(slugs.filter((s) => !readme.includes(`rezepte/${s}.md`)), 'fehlen in der README').toEqual([]);
});

test.describe('Startseite', () => {
  test.beforeEach(({ page }) => page.goto(''));

  test('zeigt alle Rezepte, passt auf den Bildschirm und ist barrierefrei', async ({ page }) => {
    await expect(page.locator('.card')).toHaveCount(slugs.length);
    for (const s of slugs) await expect(page.locator(`.card a[href$="${url(s)}"]`)).toHaveCount(1);
    await expectFits(page);
    await accessible(page);
  });

  test('Suche findet Zutaten und meldet, wenn nichts passt', async ({ page }) => {
    const search = page.getByLabel('Was hast du da?');
    const shown = page.locator('.card:visible');
    await search.fill('FETA');
    await expect(page.locator(`.card a[href$="${url('gnocchi-ratatouille-feta')}"]`)).toBeVisible();
    await expect(page.locator(`.card a[href$="${url('pilzrahm-spaetzle-champignons')}"]`)).toBeHidden();
    await search.fill('gibtesnicht');
    await expect(shown).toHaveCount(0);
    await expect(page.getByText('Kein Rezept passt dazu')).toBeVisible();
    await search.fill('');
    await expect(shown).toHaveCount(slugs.length);
  });

  test('Zeitfilter zeigt nur schnelle Rezepte', async ({ page }) => {
    await page.getByText('Bis 30 Min.').click();
    const times = await page.locator('.card:visible').evaluateAll((c) => c.map((e) => Number(e.dataset.time)));
    expect(times.length).toBeGreaterThan(0);
    expect(Math.max(...times)).toBeLessThanOrEqual(30);
  });

  test('Rezept öffnet sich über der Liste und schließt mit X, Zurück und Escape', async ({ page }) => {
    const sheet = page.getByRole('dialog');
    const card = page.locator('.card a').nth(5);
    const start = page.url();
    await page.getByLabel('Was hast du da?').fill('e'); // Suche muss erhalten bleiben
    await card.scrollIntoViewIfNeeded();
    const position = await page.evaluate(() => scrollY);
    for (const how of ['X', 'Zurück', 'Escape']) {
      await card.click();
      await expect(sheet.getByRole('heading', { name: 'Zutaten' })).toBeVisible();
      await expect(page).toHaveURL(/\/rezept\/.+\.html$/);
      if (how === 'X') await sheet.getByRole('button', { name: 'Rezept schließen' }).click();
      else if (how === 'Zurück') await page.goBack();
      else await page.keyboard.press('Escape');
      await expect(sheet, how).toBeHidden();
      await expect(page).toHaveURL(start);
      expect(Math.abs(await page.evaluate(() => scrollY) - position), 'Liste springt').toBeLessThan(3);
      await expect(page.getByLabel('Was hast du da?')).toHaveValue('e');
    }
    await page.goForward();
    await expect(sheet).toBeVisible();
  });

  test('Offenes Rezept passt, X liegt oben rechts, Haken bleiben, Neuladen klappt', async ({ page }) => {
    await page.locator('.card a').first().click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    await expectFits(page);
    await accessible(page);
    const x = await sheet.locator('.close').boundingBox();
    const box = await sheet.locator('.leaf').boundingBox();
    expect(box.x + box.width - (x.x + x.width), 'Abstand rechts').toBeLessThan(30);
    expect(x.y - box.y, 'Abstand oben').toBeLessThan(30);
    await tab(page, 'Einkaufen');
    await sheet.locator('.checks input').first().check();
    await sheet.locator('.close').click(); // auch nach dem Scrollen erreichbar
    await expect(sheet).toBeHidden();
    await page.locator('.card a').first().click();
    await expect(sheet.locator('.checks input').first()).toBeChecked();
    await page.reload(); // geteilter Link: eigene Seite
    await expect(page.getByRole('link', { name: 'Alle Rezepte' })).toBeVisible();
    await expect(page.locator('.checks input').first()).toBeChecked();
  });
});

for (const slug of slugs) {
  test(`Rezept ${slug} ist vollständig`, async ({ page }) => {
    await page.goto(url(slug));
    await expect(page.getByRole('heading', { level: 1 })).not.toBeEmpty();
    expect(await page.locator('.ingredients li').count(), 'Zutaten').toBeGreaterThan(0);
    expect(await page.locator('.steps li').count(), 'Schritte').toBeGreaterThan(0);
    expect(await page.locator('.checks li').count(), 'Einkaufsliste').toBeGreaterThan(0);
    const lines = await page.locator('.ingredients li:not(.v-fast)').allTextContents();
    const f = facts(lines);
    expect(f.unknown, 'fehlen in naehrwerte.js').toEqual([]);
    expect(f.kcal).toBeGreaterThan(300);
    expect(f.kcal).toBeLessThan(1400);
    expect(Math.abs((4 * f.protein + 4 * f.carbs + 9 * f.fat) / f.kcal - 1), 'Nährwerte passen zusammen').toBeLessThan(0.12);
    expect(f.euro).toBeGreaterThan(0.8);
    expect(f.euro).toBeLessThan(6);
    await expect(page.locator('.facts')).toContainText(`${f.kcal} kcal`);
    await expect(page.locator('.choices'), 'Gesamtzeit').toContainText(/\d+ Min\./);
    if (/Schnell-Variante ca/.test(readFileSync(new URL(`${slug}.md`, folder), 'utf8'))) {
      await page.locator('.variant label').last().click();
      await tab(page, 'Schritte');
      expect(await page.locator('.steps .v-fast li:visible').count(), 'Schritte der Schnell-Variante').toBeGreaterThan(0);
    }
    await expectFits(page);
    await accessible(page);
  });
}

test('Dunkelmodus ist an, lässt sich ausschalten und bleibt gemerkt', async ({ page }) => {
  const html = page.locator('html');
  const toggle = page.getByRole('switch', { name: 'Dunkelmodus' });
  await page.goto('');
  await expect(toggle).toBeChecked();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await toggle.click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.goto(url(slugs[0]));
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
});

test.describe('mit Animationen', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });
  test('Form wächst ins Rezept, Zutaten landen in der Form', async ({ page }) => {
    await page.addInitScript(() => {
      const start = document.startViewTransition?.bind(document);
      if (start) document.startViewTransition = (f) => { window.moved = true; return start(f); };
    });
    await page.goto('');
    await page.locator('.card a').first().click();
    await expect(page.getByRole('heading', { name: 'Zutaten' })).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.moved), 'Übergang beim Öffnen').toBe(true);
    expect(await page.locator('.top .drop').count()).toBeGreaterThan(0);
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState === 'finished'));
    expect(await page.locator('.top .drop').last().evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).isIdentity)).toBe(true);
    await page.getByRole('button', { name: 'Rezept schließen' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.getByRole('switch').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});

test('Leiste bleibt beim Scrollen oben und deckt den Text darunter ab', async ({ page }) => {
  await page.goto(url(slugs[0]));
  await page.evaluate(() => scrollTo(0, 500));
  await expect.poll(async () => (await page.locator('.bar').boundingBox()).y).toBeLessThan(20);
  for (const mode of ['dark', 'light']) {
    const alpha = await page.evaluate((m) => {
      document.documentElement.dataset.theme = m;
      const colors = getComputedStyle(document.querySelector('.bar')).backgroundImage.match(/rgba?\([^)]+\)/g);
      return Math.min(...colors.map((c) => Number(c.match(/[\d.]+/g)[3] ?? 1)));
    }, mode);
    expect(alpha, `Deckkraft (${mode})`).toBeGreaterThanOrEqual(0.85);
  }
});

test('Einkaufsliste merkt sich Haken, kopiert den Rest und lässt sich leeren', async ({ page }) => {
  // Zwischenablage nachbilden: Safari gibt sie im Test nicht zum Lesen frei
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.copied = t; } } }));
  await page.goto(url(slugs[0]));
  const boxes = page.locator('.checks input');
  const total = await boxes.count();
  const first = await page.locator('.checks span').first().textContent();
  await tab(page, 'Einkaufen');
  await boxes.first().check();
  await page.reload();
  await expect(boxes.first()).toBeChecked();

  await tab(page, 'Einkaufen');
  await page.getByRole('button', { name: 'Offene Sachen kopieren' }).click();
  await expect(page.locator('.said')).toHaveText(`${total - 1} Sachen kopiert`);
  const copied = (await page.evaluate(() => window.copied)).split('\n');
  expect(copied).toHaveLength(total - 1);
  expect(copied).not.toContain(first);

  await page.getByRole('button', { name: 'Haken entfernen' }).click();
  await page.reload();
  await expect(boxes.first()).not.toBeChecked();
});
