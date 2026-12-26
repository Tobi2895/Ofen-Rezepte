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

// Suche und Zeitfilter auf der Startseite
const finder = document.querySelector('.finder');
if (finder) {
  const cards = [...document.querySelectorAll('.card')];
  const count = document.querySelector('.count');
  const empty = document.querySelector('.empty');
  const filter = () => {
    const words = finder.q.value.toLowerCase().split(/[\s,]+/).filter(Boolean);
    const max = Number(finder.t.value);
    let shown = 0;
    for (const c of cards) {
      const ok = (max === 999 || Number(c.dataset.time) <= max) && words.every((w) => c.dataset.search.includes(w));
      c.hidden = !ok;
      shown += ok;
    }
    count.textContent = `${shown} ${shown === 1 ? 'Rezept' : 'Rezepte'}, die schnellsten zuerst`;
    count.hidden = !shown;
    empty.hidden = shown > 0;
  };
  finder.addEventListener('input', filter);
  finder.addEventListener('submit', (e) => { e.preventDefault(); finder.q.blur(); });
  filter(); // Browser stellt Eingaben beim Zurückgehen wieder her
  addEventListener('pageshow', filter);
}

// Einkaufsliste: Haken bleiben auf diesem Gerät gespeichert
const setupShop = (main) => {
  const shop = main?.querySelector('.shop');
  if (!shop) return;
  const key = `einkauf:${main.dataset.slug}`;
  const boxes = [...shop.querySelectorAll('input')];
  const name = (b) => b.nextElementSibling.textContent;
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
    const open = boxes.filter((b) => !b.checked).map(name);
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

// Rezept legt sich als Blatt über die Liste. Die Adresse ändert sich mit, damit Zurück und Teilen funktionieren.
const sheet = document.querySelector('.sheet');
if (sheet) {
  const home = document.title;
  const scroll = sheet.querySelector('.scroll');
  const links = [...document.querySelectorAll('.card a')];
  for (const a of links) a.href = a.href; // vollständige Adresse, weil sich die Seitenadresse gleich ändert
  const pages = new Map();
  const load = (url) => {
    if (!pages.has(url)) {
      const page = fetch(url).then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
        .then((html) => new DOMParser().parseFromString(html, 'text/html'));
      page.catch(() => pages.delete(url));
      pages.set(url, page);
    }
    return pages.get(url);
  };
  const animate = async (change, still) => {
    if (still || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
    root.classList.add('lifting');
    const t = document.startViewTransition(change);
    t.ready.catch(() => {});
    await t.finished.catch(() => {});
    root.classList.remove('lifting');
  };

  let current; // Link des offenen Rezepts
  const open = async (link, still) => {
    current = link;
    const page = await load(link.href);
    if (current !== link) return;
    const card = link;
    card.classList.add('morph');
    await animate(() => {
      card.classList.remove('morph');
      const main = document.importNode(page.querySelector('main'), true);
      setupShop(main);
      scroll.replaceChildren(main);
      sheet.setAttribute('aria-label', main.querySelector('h1').textContent);
      document.title = page.title;
      if (!sheet.open) sheet.showModal();
      scroll.scrollTop = 0;
    }, still);
  };
  const close = async (still) => {
    const card = current;
    current = undefined;
    if (!sheet.open) return;
    await animate(() => {
      sheet.close();
      scroll.replaceChildren();
      document.title = home;
      if (!still) card?.classList.add('morph');
    }, still);
    card?.classList.remove('morph');
  };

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
  sheet.querySelector('.close').addEventListener('click', back);
  sheet.addEventListener('cancel', (e) => { e.preventDefault(); back(); });
  sheet.addEventListener('click', (e) => { if (e.target === sheet) back(); });
  addEventListener('popstate', (e) => {
    const link = links.find((a) => a.href === e.state?.rezept);
    if (link) open(link, e.hasUAVisualTransition).catch(() => location.reload());
    else close(e.hasUAVisualTransition);
  });
}
