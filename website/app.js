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
const shop = document.querySelector('.shop');
if (shop) {
  const key = `einkauf:${document.querySelector('main').dataset.slug}`;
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
}
