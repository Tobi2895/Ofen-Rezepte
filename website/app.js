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
    setupShop(main);
    const scroll = el.querySelector('.scroll');
    scroll.replaceChildren(main);
    scroll.scrollTop = 0;
  };
  // Nachbar in der Liste, so wie sie gerade gefiltert ist
  const shown = () => links.filter((a) => !a.closest('.card').hidden);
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
      if (!link && document.activeElement === button) leaf.querySelector('.close').focus();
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
      leaf.querySelector('.scroll').scrollTop = 0;
    }, still);
  };
  const close = async (still) => {
    const card = current;
    current = undefined;
    if (!sheet.open) return;
    for (const l of sheet.querySelectorAll('.leaf')) if (l !== leaf) l.remove(); // falls gerade geblättert wird
    leaf.style.transform = '';
    if (!still) await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 80); }); // erst stellt der Browser die alte Scrollposition her
    await animate(() => {
      sheet.close();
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
  const neighbour = (dir) => {
    const page = side(dir) && ready.get(side(dir).href);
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
  const turn = async (dir, x = 0, el) => {
    const from = current;
    const link = side(dir);
    if (!link) return;
    sliding = true;
    try {
      const page = await load(link.href);
      if (current !== from) return;
      el ??= neighbour(dir);
      const end = -dir * away();
      // Mit dem Finger geht es im Schwung weiter, per Pfeil nimmt die Karte erst Fahrt auf
      const easing = x ? 'cubic-bezier(0.15, 0.6, 0.35, 1)' : 'cubic-bezier(0.5, 0, 0.25, 1)';
      const ms = x ? 340 : 480;
      await Promise.all([glide(leaf, pushed(x), pushed(end), ms, easing), glide(el, below(x), below(end), ms, easing)]);
      if (current !== from) return el.remove(); // inzwischen geschlossen
      leaf.remove();
      leaf = el;
      leaf.inert = false;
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
  sheet.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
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
    if (e.pointerType === 'mouse' || !e.isPrimary || sliding || !current || e.target.closest('.close')) return;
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
