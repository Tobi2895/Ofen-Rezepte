import { taste } from './logik.js';

// Dunkelmodus an und aus, bleibt auf diesem Gerät gespeichert
const root = document.documentElement;
const mode = document.querySelector('.mode');
const paint = () => {
  mode.setAttribute('aria-checked', root.dataset.theme === 'dark');
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--grund').trim();
};
paint();
mode.addEventListener('click', () => {
  const change = () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('modus', root.dataset.theme); } catch {}
    paint();
  };
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
  const box = mode.lastElementChild.getBoundingClientRect();
  root.style.setProperty('--x', `${box.x + box.width / 2}px`);
  root.style.setProperty('--y', `${box.y + box.height / 2}px`);
  root.classList.add('switching');
  document.startViewTransition(change).finished.finally(() => root.classList.remove('switching'));
});
// Seite kommt aus dem Zwischenspeicher zurück: Modus kann sich inzwischen geändert haben
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  try { root.dataset.theme = localStorage.getItem('modus') === 'light' ? 'light' : 'dark'; } catch {}
  paint();
});

// Beim Öffnen wächst genau die angetippte Form ins Rezept
addEventListener('pageswap', (e) => {
  const to = e.viewTransition && e.activation?.entry?.url;
  const card = to && [...document.querySelectorAll('.card a')].find((a) => a.href === to);
  if (!card) return;
  card.classList.add('morph');
  e.viewTransition.finished.finally(() => card.classList.remove('morph'));
});

// Einkaufsliste und Wochenplan liegen auf diesem Gerät. liste.js und woche.js benutzen denselben Speicher.
const DAYS = { mo: 'Montag', di: 'Dienstag', mi: 'Mittwoch', do: 'Donnerstag', fr: 'Freitag', sa: 'Samstag', so: 'Sonntag' };
const store = {
  read(key, empty) { try { return JSON.parse(localStorage.getItem(key)) ?? empty; } catch { return empty; } },
  write(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} badge(); },
  list: () => store.read('auswahl', {}), // { rezept: Portionen }
  setList: (v) => store.write('auswahl', v),
  plan: () => store.read('wochenplan', {}), // { mo: { slug, title, p } }
  setPlan: (v) => store.write('wochenplan', v),
  // Alles, wofür eingekauft wird. Geplante Rezepte zählen nicht doppelt, wenn sie auch einzeln auf der Liste stehen.
  entries() {
    const plan = store.plan();
    const planned = Object.keys(DAYS).filter((d) => plan[d]).map((day) => ({ day, slug: plan[day].slug, p: plan[day].p }));
    return [...planned, ...Object.entries(store.list()).filter(([slug]) => !planned.some((e) => e.slug === slug)).map(([slug, p]) => ({ slug, p }))];
  },
};
// Was schon gekocht wurde: { rezept: [{ d: Datum, t: Titel, s: Sterne, n: Notiz, p: Portionen, fast, sent: schon kopiert }] }
const cookbook = {
  all: () => store.read('gekocht', {}),
  of: (slug) => cookbook.all()[slug] ?? [],
  set(slug, log) {
    const all = cookbook.all();
    if (log.length) all[slug] = log; else delete all[slug];
    store.write('gekocht', all);
    showLog();
  },
};
const day = (d) => `${Number(d.slice(8))}.${Number(d.slice(5, 7))}.`;
const showLog = () => {
  const all = cookbook.all();
  const flat = Object.values(all).flat();
  const fresh = flat.filter((e) => !e.sent).length;
  for (const b of document.querySelectorAll('.report')) {
    b.textContent = fresh ? `${fresh} neue ${fresh === 1 ? 'Rückmeldung' : 'Rückmeldungen'} kopieren` : 'Alle nochmal kopieren';
    b.closest('.log, .send').hidden = !flat.length;
  }
  for (const c of document.querySelectorAll('.card')) {
    const log = all[decodeURIComponent(c.querySelector('a').pathname.split('/').pop().replace('.html', ''))];
    const was = c.querySelector('.was');
    was.hidden = !log;
    if (!log) continue;
    const stars = log.findLast((e) => e.s)?.s;
    was.textContent = `${stars ? `★ ${stars} von 5, zuletzt` : 'Zuletzt'} am ${day(log.map((e) => e.d).sort().at(-1))}`;
  }
};
document.addEventListener('click', async (e) => {
  const b = e.target.closest('.report');
  if (!b) return;
  const all = cookbook.all();
  const flat = Object.values(all).flat();
  const some = flat.some((x) => !x.sent) ? flat.filter((x) => !x.sent) : flat;
  const told = b.parentElement.nextElementSibling;
  const lines = some.sort((x, y) => x.d.localeCompare(y.d)).map((x) => `- ${x.t} (${day(x.d)}${x.d.slice(0, 4)}, ${x.p} Portionen${x.fast ? ', Schnell-Variante' : ''}): ${[x.s && `${x.s} von 5 Sternen`, x.n].filter(Boolean).join('. ') || 'gekocht, ohne Anmerkung'}`);
  try {
    await navigator.clipboard.writeText(`Rückmeldungen zu den Ofen-Rezepten:\n${lines.join('\n')}`);
  } catch { told.textContent = 'Kopieren geht in diesem Browser nicht.'; return; }
  for (const x of some) x.sent = true;
  store.write('gekocht', all);
  showLog();
  told.textContent = `${some.length} kopiert. Jetzt in den Chat einfügen.`;
});
for (const e of ['storage', 'pageshow']) addEventListener(e, showLog);

window.planung = { store, DAYS, cookbook };
const badge = () => {
  const n = store.entries().length;
  const b = document.querySelector('.cart b');
  b.hidden = !n;
  b.textContent = n;
  b.parentElement.setAttribute('aria-label', n ? `Einkaufsliste, ${n} ${n === 1 ? 'Rezept' : 'Rezepte'}` : 'Einkaufsliste');
};
badge();
for (const e of ['storage', 'pageshow']) addEventListener(e, badge);

// Suche nach Resten, Zeitfilter und Zufallsrezept auf der Startseite
const finder = document.querySelector('.finder');
if (finder) {
  const grid = document.querySelector('.grid');
  const cards = [...document.querySelectorAll('.card')]; // schon nach Zeit sortiert
  const count = document.querySelector('.count');
  const empty = document.querySelector('.empty');
  const lucky = document.querySelector('.lucky');
  // Einzahl und Mehrzahl gleich behandeln: Zwiebeln findet Zwiebel
  const stem = (w) => (w.length > 4 ? w.replace(/(en|n|e)$/, '') : w);
  // Wörter, die sonst das Falsche finden würden: Tomatenmark, Paprikapulver, Kichererbsen, Frühlingszwiebeln
  const strict = [[/^tomaten?$/, /tomate(?!nmark)/], [/^paprikas?$/, /paprika(?! edels|pulver)/], [/^erbsen?$/, /(?<!kicher)erbse/], [/^zwiebeln?$/, /(?<!frühlings)zwiebel/]];
  const has = (text, term) => term.split(/\s+/).every((w) => strict.find(([re]) => re.test(w))?.[1].test(text) ?? text.includes(stem(w)));
  const filter = () => {
    const raw = finder.q.value.toLowerCase();
    const terms = [...new Set((raw.includes(',') ? raw.split(',') : raw.split(/\s+/)).map((t) => t.trim()).filter(Boolean))];
    const max = Number(finder.t.value);
    const found = [];
    for (const c of cards) {
      const hits = terms.filter((t) => has(c.dataset.search, t));
      c.hidden = !((max === 999 || Number(c.dataset.time) <= max) && (!terms.length || hits.length));
      const label = c.querySelector('.hits');
      label.hidden = c.hidden || terms.length < 2;
      label.textContent = `${hits.length} von ${terms.length}: ${hits.map((t) => t[0].toUpperCase() + t.slice(1)).join(', ')}`;
      if (!c.hidden) found.push([hits.length, c]);
    }
    found.sort((a, b) => b[0] - a[0]); // bei Gleichstand bleibt die Reihenfolge nach Zeit
    grid.append(...found.map(([, c]) => c), ...cards.filter((c) => c.hidden));
    const n = found.length;
    count.textContent = `${n} ${n === 1 ? 'Rezept' : 'Rezepte'}, ${terms.length > 1 ? 'meiste Treffer' : 'schnellste'} zuerst`;
    count.hidden = lucky.hidden = !n;
    empty.hidden = n > 0;
  };
  finder.addEventListener('input', filter);
  finder.addEventListener('submit', (e) => { e.preventDefault(); finder.q.blur(); });
  filter(); // Browser stellt Eingaben beim Zurückgehen wieder her
  addEventListener('pageshow', filter);

  let last;
  lucky.addEventListener('click', () => {
    const open = cards.filter((c) => !c.hidden);
    const slug = (c) => decodeURIComponent(c.querySelector('a').pathname.split('/').pop().replace('.html', ''));
    const good = open.filter((c) => taste(cookbook.of(slug(c))) < 0.8); // nicht gerade erst gekocht oder schlecht bewertet
    const from = good.length > 1 ? good : open;
    const pick = from.length > 1 ? from.filter((c) => c !== last) : from; // nicht zweimal dasselbe
    last = pick[Math.floor(Math.random() * pick.length)];
    last.querySelector('a').click();
  });
}

// Schnell-Variante, Portionen und gemeinsame Einkaufsliste im Rezept
// „Backen starten“: Restzeit, glühender Rand und langsam bräunende Form. Läuft über die Uhrzeit weiter, auch nach dem Neuladen.
const oven = {
  get() {
    const b = store.read('backen', null);
    return b && Date.now() - b.start < (b.to + 60) * 60000 ? b : null; // vergessene Backzeit verfällt
  },
  set(v) { try { if (v) localStorage.setItem('backen', JSON.stringify(v)); else localStorage.removeItem('backen'); } catch {} heat(); },
};
const heat = () => {
  const b = oven.get();
  for (const main of document.querySelectorAll('main[data-bake]')) {
    const box = main.querySelector('.bake');
    if (!box) continue;
    const on = b?.slug === main.dataset.slug;
    box.querySelector('.start').hidden = box.querySelector('.hint').hidden = on;
    box.querySelector('.oven').hidden = !on;
    main.toggleAttribute('data-glut', on);
    if (!on) { main.style.removeProperty('--braun'); continue; }
    const min = (Date.now() - b.start) / 60000;
    const now = b.stops.find(([at]) => min >= at && min < at + 2);
    const next = b.stops.find(([at]) => at > min);
    const [until, text] = next ? [next[0], `bis zum nächsten Handgriff (Schritt ${next[1]})`]
      : min < b.from ? [b.from, 'bis zum Prüfen']
        : min < b.to ? [b.to, 'bis spätestens fertig. Jetzt schon prüfen.'] : [0, 'Raus aus dem Ofen'];
    const s = Math.max(0, Math.ceil((until - min) * 60));
    box.querySelector('.left').textContent = until ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'Fertig';
    const task = box.querySelector('.task');
    const say = now ? `${text}. Schritt ${now[1]} ist jetzt dran.` : text;
    if (task.textContent !== say) task.textContent = say; // nur bei Änderung, sonst liest ein Screenreader jede Sekunde vor
    main.style.setProperty('--braun', Math.min(1, Math.max(0, (min / b.to - 0.2) / 0.8)).toFixed(3));
  }
};
const setupBake = (main) => {
  const box = main?.querySelector('.bake');
  if (!box) return;
  box.querySelector('.start').addEventListener('click', () => {
    const times = JSON.parse(main.dataset.bake);
    const { stops, from, to } = (main.dataset.mode === 'fast' && times.fast) || times.norm;
    const more = main.querySelector('.portions').p.value !== '2'; // größere Menge: 5–10 Min. länger
    oven.set({ slug: main.dataset.slug, start: Date.now(), stops, from: from + (more ? 5 : 0), to: to + (more ? 10 : 0) });
  });
  box.querySelector('.stop').addEventListener('click', () => oven.set());
};
// Am Handy zeigt die Leiste unten immer nur einen Abschnitt, am PC stehen alle nebeneinander
const setupTabs = (main) => {
  const tabs = main?.querySelector('.tabs');
  if (!tabs) return;
  const go = (to) => {
    main.dataset.tab = to;
    for (const b of tabs.children) b.setAttribute('aria-pressed', b.dataset.to === to);
  };
  go(oven.get()?.slug === main.dataset.slug ? 'schritte' : 'zutaten'); // beim Backen zählen die Schritte
  tabs.addEventListener('click', (e) => {
    const to = e.target.closest('button')?.dataset.to;
    if (!to) return;
    main.classList.add('tabbed');
    go(to);
    main.querySelector('.cols').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
};

// „Schon gekocht?“: Sterne und Notiz, bleibt auf diesem Gerät
const setupCooked = (main) => {
  const box = main?.querySelector('.cooked');
  if (!box) return;
  const { slug } = main.dataset;
  const form = box.querySelector('form');
  const draft = `entwurf:${slug}`; // Angefangenes übersteht Blättern und Neuladen
  try { form.n.value = sessionStorage.getItem(draft) ?? ''; } catch {}
  form.n.addEventListener('input', () => { try { sessionStorage.setItem(draft, form.n.value); } catch {} });
  const show = () => {
    const log = cookbook.of(slug);
    box.querySelector('.past').replaceChildren(...log.map((e, i) => {
      const li = document.createElement('li');
      const text = document.createElement('span');
      text.textContent = `${day(e.d)}${e.d.slice(0, 4)}${e.s ? `, ★ ${e.s} von 5` : ''}${e.fast ? ', Schnell-Variante' : ''}`;
      if (e.n) text.append(Object.assign(document.createElement('small'), { textContent: e.n }));
      const x = Object.assign(document.createElement('button'), { type: 'button', className: 'out', textContent: '×', ariaLabel: `Eintrag vom ${day(e.d)} löschen` });
      x.addEventListener('click', () => { cookbook.set(slug, cookbook.of(slug).filter((_, k) => k !== i)); box.querySelector('.noted').textContent = 'Eintrag gelöscht'; show(); });
      li.append(text, x);
      return li;
    }).reverse());
    showLog();
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const now = new Date();
    const d = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    cookbook.set(slug, [...cookbook.of(slug), { d, t: main.querySelector('h1').textContent, s: Number(form.s.value) || undefined, n: form.n.value.trim() || undefined,
      p: Number(main.querySelector('.portions').p.value), fast: main.dataset.mode === 'fast' || undefined }]);
    form.reset();
    try { sessionStorage.removeItem(draft); } catch {}
    box.querySelector('.noted').textContent = 'Gespeichert';
    show();
  });
  show();
};
setInterval(heat, 1000);
for (const e of ['storage', 'pageshow']) addEventListener(e, heat);

const setupChoices = (main) => {
  if (!main) return;
  const { slug } = main.dataset;
  const [variant, portions, collect, day] = ['.variant', '.portions', '.collect', '.plan-day'].map((q) => main.querySelector(q));
  const title = main.querySelector('h1').textContent;
  const marks = [...main.querySelectorAll('.m')].map((m) => [m, m.innerHTML]);
  variant?.addEventListener('change', () => { main.dataset.mode = variant.v.value; });
  const show = () => {
    const p = portions.p.value;
    for (const [m, original] of marks) {
      if (p === '2') m.innerHTML = original;
      else m.textContent = m.dataset[p];
    }
    for (const b of main.querySelectorAll('.bigger')) b.hidden = p === '2';
    for (const b of main.querySelectorAll('.rest [data-p]')) b.hidden = b.dataset.p !== p;
    const rest = main.querySelector('.rest');
    if (rest) rest.hidden = !rest.querySelector('[data-p]:not([hidden])');
    if (!collect) return;
    const plan = store.plan();
    const planned = Object.keys(DAYS).find((d) => plan[d]?.slug === slug);
    const on = slug in store.list() || !!planned;
    collect.setAttribute('aria-pressed', on);
    collect.disabled = !!planned;
    collect.textContent = planned ? 'Über den Wochenplan auf der Liste' : on ? 'Auf der gemeinsamen Einkaufsliste' : 'Zur gemeinsamen Einkaufsliste';
    day.replaceChildren(new Option(planned ? 'Nicht mehr einplanen' : 'Tag auswählen', ''), ...Object.entries(DAYS).map(([d, name]) => new Option(
      plan[d] && plan[d].slug !== slug ? `${name} (ersetzt ${plan[d].title})` : name, d)));
    day.value = planned ?? '';
  };
  portions.addEventListener('change', () => {
    const p = Number(portions.p.value);
    const list = store.list();
    if (slug in list) store.setList({ ...list, [slug]: p });
    const plan = store.plan();
    for (const d in plan) if (plan[d].slug === slug) plan[d].p = p;
    store.setPlan(plan);
    show();
  });
  collect?.addEventListener('click', () => {
    const list = store.list();
    if (slug in list) delete list[slug];
    else list[slug] = Number(portions.p.value);
    store.setList(list);
    show();
  });
  day?.addEventListener('change', () => {
    const plan = store.plan();
    for (const d in plan) if (plan[d].slug === slug) delete plan[d];
    if (day.value) plan[day.value] = { slug, title, p: Number(portions.p.value) };
    store.setPlan(plan);
    show();
  });
  portions.p.value = store.entries().find((e) => e.slug === slug)?.p ?? 2;
  show();
};

// Einkaufsliste: Haken bleiben auf diesem Gerät gespeichert
const setupShop = (main) => {
  const shop = main?.querySelector('.shop');
  if (!shop) return;
  const key = `einkauf:${main.dataset.slug}`;
  const boxes = [...shop.querySelectorAll('input')];
  const names = new Map(boxes.map((b) => [b, b.nextElementSibling.textContent])); // fester Name, auch wenn Mengen umgerechnet werden
  const name = (b) => names.get(b);
  const said = shop.querySelector('.said');
  const save = () => {
    try { localStorage.setItem(key, JSON.stringify(boxes.filter((b) => b.checked).map(name))); } catch {}
  };
  try {
    const done = JSON.parse(localStorage.getItem(key)) ?? [];
    for (const b of boxes) b.checked = done.includes(name(b));
  } catch {}
  shop.addEventListener('change', save);
  shop.querySelector('.reset').addEventListener('click', () => {
    for (const b of boxes) b.checked = false;
    save();
    said.textContent = 'Haken entfernt';
  });
  shop.querySelector('.copy').addEventListener('click', async () => {
    const open = boxes.filter((b) => !b.checked).map((b) => b.nextElementSibling.textContent);
    if (!open.length) { said.textContent = 'Alles abgehakt, nichts zu kopieren'; return; }
    try {
      await navigator.clipboard.writeText(open.join('\n'));
      said.textContent = `${open.length} Sachen kopiert`;
    } catch {
      said.textContent = 'Kopieren geht in diesem Browser nicht. Markiere die Liste und kopiere sie von Hand.';
    }
  });
};


setupShop(document.querySelector('main[data-slug]'));
setupChoices(document.querySelector('main[data-slug]'));
setupBake(document.querySelector('main[data-slug]'));
setupTabs(document.querySelector('main[data-slug]'));
setupCooked(document.querySelector('main[data-slug]'));
showLog();

// Rezept legt sich als Blatt über die Liste. Die Adresse ändert sich mit, damit Zurück und Teilen funktionieren.
const sheet = document.querySelector('.sheet');
if (sheet) {
  const home = document.title;
  // Fokus aufs Blatt statt aufs X, sonst malt der Browser dort ungefragt den gelben Rahmen. Mit Tab kommt man weiter zum X.
  sheet.tabIndex = -1;
  const rest = () => sheet.focus({ preventScroll: true });
  let leaf = sheet.querySelector('.leaf'); // die Karte, die gerade oben liegt
  const [prev, next, now] = ['.prev', '.next', '.now'].map((s) => sheet.querySelector(s));
  const links = [...document.querySelectorAll('.card a')];
  for (const a of links) a.href = a.href; // vollständige Adresse, weil sich die Seitenadresse gleich ändert
  const pages = new Map();
  const ready = new Map(); // fertig geladene Rezepte
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const load = (url) => {
    if (!pages.has(url)) {
      const page = fetch(url).then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
        .then((html) => new DOMParser().parseFromString(html, 'text/html'));
      page.then((p) => ready.set(url, p), () => {});
      page.catch(() => pages.delete(url));
      pages.set(url, page);
    }
    return pages.get(url);
  };
  const animate = async (change, still) => {
    if (still || !document.startViewTransition || calm()) return change();
    root.classList.add('lifting');
    let done = false;
    const once = () => { if (!done) { done = true; change(); } };
    const t = document.startViewTransition(once);
    t.ready.catch(() => {});
    t.updateCallbackDone.catch(() => {});
    // Sicherung: Kommt der Browser nicht in Gang, ohne Animation weitermachen
    const late = setTimeout(() => { if (!done) { once(); t.skipTransition(); } }, 600);
    const stuck = new Promise((r) => { setTimeout(() => { t.skipTransition(); r(); }, 2500); });
    await Promise.race([t.finished.catch(() => {}), stuck]);
    clearTimeout(late);
    root.classList.remove('lifting');
  };

  let current; // Link des offenen Rezepts
  let first; // Rezept, mit dem das Blatt geöffnet wurde
  let sliding = false;
  const fill = (el, page) => {
    const main = document.importNode(page.querySelector('main'), true);
    setupShop(main); // vor den Portionen, damit die Haken am Originaltext hängen
    setupChoices(main);
    setupBake(main);
    setupTabs(main);
    const scroll = el.querySelector('.scroll');
    scroll.replaceChildren(main);
    setupCooked(main);
    scroll.scrollTop = 0;
    heat();
  };
  // Nachbar in der Liste, so wie sie gerade gefiltert ist
  const shown = () => [...document.querySelectorAll('.card:not([hidden]) a')];
  const side = (dir) => {
    const list = shown();
    const i = list.indexOf(current);
    return i < 0 ? undefined : list[i + dir];
  };
  const settle = (page) => {
    const name = page.querySelector('h1').textContent;
    sheet.setAttribute('aria-label', name);
    document.title = page.title;
    for (const [button, dir] of [[prev, -1], [next, 1]]) {
      const link = side(dir);
      if (!link && document.activeElement === button) rest();
      button.hidden = !link;
      if (link) load(link.href).catch(() => {}); // Nachbarn schon laden, damit das Wischen sofort klappt
    }
    return name;
  };
  const open = async (link, still) => {
    current = first = link;
    const page = await load(link.href);
    if (current !== link) return;
    const card = link;
    card.classList.add('morph');
    await animate(() => {
      card.classList.remove('morph');
      leaf.classList.remove('still');
      fill(leaf, page);
      settle(page);
      now.textContent = '';
      if (!sheet.open) sheet.showModal();
      rest();
      leaf.querySelector('.scroll').scrollTop = 0;
    }, still);
  };
  const close = async (still) => {
    const card = current;
    current = undefined;
    if (!sheet.open) return;
    for (const l of sheet.querySelectorAll('.leaf')) if (l !== leaf) l.remove(); // falls gerade geblättert wird
    if (!still) await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 80); }); // erst stellt der Browser die alte Scrollposition her
    await animate(() => {
      sheet.close();
      for (const a of leaf.getAnimations()) a.cancel(); // erst jetzt, damit eine weggezogene Karte von dort zurück in die Liste schrumpft
      leaf.style.transform = '';
      leaf.querySelector('.scroll').replaceChildren();
      document.title = home;
      if (card !== first) { // Nach dem Blättern liegt das Rezept vielleicht woanders in der Liste
        const box = card?.getBoundingClientRect();
        if (box && (box.top < 80 || box.bottom > innerHeight)) card.scrollIntoView({ block: 'center' });
      }
      if (!still) card?.classList.add('morph');
    }, still);
    card?.classList.remove('morph');
  };

  // Blättern wie im Kartenstapel: Die obere Karte wird weggeschoben, die nächste liegt darunter und kommt nach vorn
  const away = () => (innerWidth + leaf.offsetWidth) * 0.56; // ab hier ist die Karte ganz draußen
  const pushed = (x) => `translateX(${x}px) rotate(${(x / away()) * 9}deg)`;
  const below = (x) => `scale(${0.9 + 0.1 * Math.min(1, Math.abs(x) / away())})`;
  const neighbour = (dir, link = side(dir)) => {
    const page = link && ready.get(link.href);
    if (!page) return;
    const el = leaf.cloneNode(true);
    el.classList.add('still');
    el.inert = true; // erst bedienbar, wenn sie oben liegt
    el.style.transform = below(0);
    leaf.before(el);
    fill(el, page);
    return el;
  };
  const glide = (el, from, to, ms, easing) => el?.animate([{ transform: from }, { transform: to }], { duration: calm() ? 0 : ms, easing, fill: 'both' })
    .finished.catch(() => {});
  const turn = async (dir, x = 0, el, link = side(dir)) => {
    const from = current;
    if (!link) return;
    sliding = true;
    try {
      const page = await load(link.href);
      if (current !== from) return;
      el ??= neighbour(dir, link);
      const end = -dir * away();
      // Mit dem Finger geht es im Schwung weiter, per Pfeil nimmt die Karte erst Fahrt auf
      const easing = x ? 'cubic-bezier(0.15, 0.6, 0.35, 1)' : 'cubic-bezier(0.5, 0, 0.25, 1)';
      const ms = x ? 340 : 480;
      // Zutaten fallen und Abschnitte tauchen auf wie beim Öffnen, sobald die obere Karte den Blick freigibt
      el?.style.setProperty('--spaeter', x ? '0s' : '0.15s');
      el?.classList.remove('still');
      await Promise.all([glide(leaf, pushed(x), pushed(end), ms, easing), glide(el, below(x), below(end), ms, easing)]);
      if (current !== from) return el.remove(); // inzwischen geschlossen
      const focused = leaf.contains(document.activeElement);
      leaf.remove();
      leaf = el;
      leaf.inert = false;
      if (focused) rest(); // sonst reagieren die Pfeiltasten nicht mehr
      for (const a of leaf.getAnimations()) a.cancel();
      leaf.style.transform = '';
      current = link;
      history.replaceState({ rezept: link.href }, '', link.href); // X führt weiter direkt zur Liste
      now.textContent = settle(page);
    } catch {
      location.href = link.href;
    } finally {
      sliding = false;
    }
  };
  // Schnelles Drücken geht nicht verloren, sondern wird nacheinander abgearbeitet
  let waiting = 0;
  const step = async (dir) => {
    waiting += dir;
    if (sliding) return;
    while (waiting && current) {
      const d = Math.sign(waiting);
      waiting -= d;
      await turn(d);
    }
    waiting = 0;
  };
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  sheet.addEventListener('click', (e) => {
    const target = e.target.closest('.rest a');
    const link = target && links.find((a) => a.href === target.href);
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (!sliding) turn(1, 0, undefined, link);
  });
  sheet.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('select, input, textarea')) return;
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });

  let drag;
  const track = (e) => {
    const x = e.clientX - drag.x;
    const dir = x < 0 ? 1 : -1;
    if (dir !== drag.dir) {
      drag.el?.remove();
      drag.dir = dir;
      drag.el = neighbour(dir);
    }
    drag.dx = drag.el ? x : x / 4; // am Ende der Liste federt es nur
    leaf.style.transform = pushed(drag.dx);
    if (drag.el) drag.el.style.transform = below(drag.dx);
  };
  sheet.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !e.isPrimary || sliding || !current || e.target.closest('.close, textarea')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
  });
  sheet.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.on) {
      const [dx, dy] = [Math.abs(e.clientX - drag.x), Math.abs(e.clientY - drag.y)];
      if (dy > 10 && dy > dx) drag = undefined; // normales Scrollen
      if (!drag || dx < 10) return;
      drag.on = true;
      drag.x = e.clientX;
      try { sheet.setPointerCapture(e.pointerId); } catch {}
    }
    track(e);
  });
  const drop = async (e) => {
    if (drag?.id !== e.pointerId) return;
    const { on, el, dx = 0, dir, t } = drag;
    drag = undefined;
    if (!on) return;
    const far = Math.abs(dx) > leaf.offsetWidth * 0.25 || Math.abs(dx) / (e.timeStamp - t) > 0.4;
    if (e.type === 'pointerup' && el && far) return turn(dir, dx, el);
    sliding = true;
    const old = leaf;
    const spring = 'cubic-bezier(0.3, 1.3, 0.5, 1)'; // losgelassen: federt zurück
    await Promise.all([glide(old, pushed(dx), pushed(0), 320, spring), glide(el, below(dx), below(0), 320, 'ease-out')]);
    el?.remove();
    for (const a of old.getAnimations()) a.cancel();
    old.style.transform = '';
    sliding = false;
  };
  sheet.addEventListener('pointerup', drop);
  sheet.addEventListener('pointercancel', drop);

  // Nach unten wegwischen schließt. Nur ganz oben im Rezept, sonst wird normal gescrollt.
  // Mit touchmove statt Zeigern: Nur so lässt sich das Scrollen des Browsers verhindern.
  let pull;
  const pulled = (y) => `translateY(${y}px) scale(${1 - Math.min(y, 600) / 4000})`;
  sheet.addEventListener('touchstart', (e) => {
    pull = undefined;
    if (e.touches.length > 1 || sliding || !current || e.target.closest('.close, select, textarea') || leaf.querySelector('.scroll').scrollTop > 0) return;
    pull = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp, dy: 0 };
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (!pull) return;
    if (e.touches.length > 1 && !pull.on) { pull = undefined; return; }
    const [dx, dy] = [e.touches[0].clientX - pull.x, e.touches[0].clientY - pull.y];
    if (!pull.on) {
      if (!dx && !dy) return;
      if (drag?.on || dy <= Math.abs(dx)) { pull = undefined; return; }
      pull.on = true;
      drag = undefined;
    }
    if (e.cancelable) e.preventDefault();
    pull.dy = Math.max(0, dy);
    leaf.style.transform = pulled(pull.dy);
  }, { passive: false });
  const release = async (e) => {
    if (!pull) return;
    const { on, dy, t } = pull;
    pull = undefined;
    if (!on) return;
    sliding = true;
    if (e.type === 'touchend' && (dy > 140 || (dy > 40 && dy / (e.timeStamp - t) > 0.5)) && history.state?.rezept) {
      glide(leaf, pulled(dy), pulled(dy + 60), 220, 'ease-out'); // Schwung, bis der Browser zurückgeht
      sliding = false;
      return back();
    }
    const old = leaf;
    await glide(old, pulled(dy), pulled(0), 320, 'cubic-bezier(0.3, 1.3, 0.5, 1)');
    for (const a of old.getAnimations()) a.cancel();
    old.style.transform = '';
    sliding = false;
  };
  sheet.addEventListener('touchend', release);
  sheet.addEventListener('touchcancel', release);

  for (const a of links) {
    a.addEventListener('pointerdown', () => load(a.href).catch(() => {}));
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // neuer Tab
      e.preventDefault();
      if (current) return;
      open(a).then(() => {}, () => { location.href = a.href; });
      history.pushState({ rezept: a.href }, '', a.href);
    });
  }
  const back = () => { if (history.state?.rezept) history.back(); };
  sheet.addEventListener('cancel', (e) => { e.preventDefault(); back(); });
  sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('.close')) back(); });
  addEventListener('popstate', (e) => {
    const link = links.find((a) => a.href === e.state?.rezept);
    if (link) open(link, e.hasUAVisualTransition).catch(() => location.reload());
    else close(e.hasUAVisualTransition);
  });
}
