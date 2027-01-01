// Door wood and interior core swatches. Prices stay in the calculator.
window.DoorPick18 = (() => {
  const ROOT = '/woodwork/assets/doors/';
  const en = () => document.documentElement.lang === 'en';
  const t = (a, b) => en() ? b : a;
  let catalog = null;
  let loading = null;

  function load() {
    if (catalog) return Promise.resolve(catalog);
    if (!loading) loading = fetch(ROOT + 'catalog.json', { credentials: 'same-origin' })
      .then(r => { if (!r.ok) throw Error('catalog'); return r.json(); })
      .then(rows => { catalog = rows; return rows; });
    return loading;
  }
  const find = code => catalog?.find(row => row.code === code) || null;
  const title = item => item ? `${item.name_ar} · ${item.name_en}` : '';
  const line = (part, item) => `${part}: ${item.code} · ${item.name_ar} · ${item.name_en}`;

  function fillChosen(box, item, empty) {
    box.replaceChildren();
    if (!item) {
      box.textContent = empty;
      return;
    }
    const img = document.createElement('img');
    img.src = ROOT + item.image;
    img.alt = '';
    img.width = 72;
    img.height = 40;
    const text = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = t(item.name_ar, item.name_en);
    const sub = document.createElement('span');
    sub.textContent = item.code + ' · ' + t(item.name_en, item.name_ar);
    text.append(name, sub);
    box.append(img, text);
  }

  function mount(box, kind, chosen, onPick) {
    const wrap = document.createElement('div');
    wrap.className = 'doorPick18';
    const woodGrid = document.createElement('div');
    woodGrid.className = 'decorGrid18';
    const coreGrid = document.createElement('div');
    coreGrid.className = 'decorGrid18';
    const woodStatus = document.createElement('div');
    woodStatus.className = 'decorChosen18';
    woodStatus.setAttribute('aria-live', 'polite');
    const coreStatus = document.createElement('div');
    coreStatus.className = 'decorChosen18';
    coreStatus.setAttribute('aria-live', 'polite');
    const note = document.createElement('small');
    note.className = 'hint16';
    note.textContent = t('العينات توضيحية وقد تختلف درجات اللون والعروق', 'Samples are illustrative. Colour and grain may differ');
    const woodTitle = document.createElement('strong');
    woodTitle.textContent = t('نوع الخشب', 'Wood type');
    wrap.append(woodTitle, woodStatus, woodGrid);
    if (kind === 'interior-door') {
      const coreTitle = document.createElement('strong');
      coreTitle.textContent = t('الحشوة / اللوح', 'Core / board');
      wrap.append(coreTitle, coreStatus, coreGrid);
    }
    wrap.append(note);
    box.append(wrap);
    let shownWood = '', shownCore = '';

    function card(item, selected, grid) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'decorCard18';
      const img = document.createElement('img');
      img.src = ROOT + item.image;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      const cap = document.createElement('span');
      cap.textContent = t(item.name_ar, item.name_en);
      const sub = document.createElement('small');
      sub.textContent = t(item.name_en, item.name_ar);
      b.append(img, cap, sub);
      b.title = title(item);
      const on = selected === item.code;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on) b.classList.add('isSelected18');
      b.onclick = () => onPick(item);
      grid.append(b);
      return on ? b : null;
    }

    function draw() {
      if (!catalog) return;
      const saved = chosen();
      woodGrid.replaceChildren();
      coreGrid.replaceChildren();
      let woodCard = null, coreCard = null;
      for (const item of catalog) {
        if (item.kind === 'wood') woodCard = card(item, saved.wood, woodGrid) || woodCard;
        else if (kind === 'interior-door') coreCard = card(item, saved.core, coreGrid) || coreCard;
      }
      const wood = find(saved.wood);
      const core = find(saved.core);
      fillChosen(woodStatus, wood, t('لم يُختر خشب بعد', 'No wood selected yet'));
      if (kind === 'interior-door') fillChosen(coreStatus, core, t('لم تُختر حشوة بعد', 'No core selected yet'));
      if (woodCard && saved.wood && saved.wood !== shownWood) {
        shownWood = saved.wood;
        requestAnimationFrame(() => woodCard.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
      }
      if (coreCard && saved.core && saved.core !== shownCore) {
        shownCore = saved.core;
        requestAnimationFrame(() => coreCard.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
      }
      if (!saved.wood) shownWood = '';
      if (!saved.core) shownCore = '';
    }

    load().then(draw).catch(() => { woodStatus.textContent = t('تعذّر تحميل عينات الأبواب', 'The door samples could not be loaded'); });
    return { refresh: draw };
  }

  function rgb(hex) {
    const n = hex.slice(1).match(/../g).map(v => parseInt(v, 16));
    return [`rgb(${n.join(',')})`, `rgb(${n.join(', ')})`, hex.toLowerCase(), 'url(#sketch' + hex.slice(1).toLowerCase() + ')'];
  }

  function paint(svg, fills, item) {
    if (!svg || !item || !fills.length) return;
    let defs = svg.querySelector('defs');
    if (!defs) {
      defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      svg.prepend(defs);
    }
    let pattern = svg.querySelector('[id="doorPick18"]');
    if (!pattern) {
      pattern = document.createElementNS('http://www.w3.org/2000/svg', 'pattern');
      pattern.id = 'doorPick18';
      pattern.setAttribute('patternUnits', 'userSpaceOnUse');
      pattern.setAttribute('width', '48');
      pattern.setAttribute('height', '96');
      const image = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      image.setAttribute('href', ROOT + item.image);
      image.setAttribute('width', '48');
      image.setAttribute('height', '96');
      image.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      pattern.append(image);
      defs.append(pattern);
    } else {
      pattern.querySelector('image')?.setAttribute('href', ROOT + item.image);
    }
    const want = new Set(fills.flatMap(fill => fill ? rgb(fill) : []));
    svg.querySelectorAll('[fill]').forEach(el => {
      const value = (el.getAttribute('fill') || '').trim().toLowerCase();
      if (want.has(value)) el.setAttribute('fill', 'url(#doorPick18)');
    });
  }

  const canvases = new Map();
  const pending = new Set();
  const colours = new Map();

  function remember(colour, item) {
    if (!colour || !item) return;
    const canvas = canvases.get(item.image);
    if (!canvas) {
      loadCanvas(item);
      return;
    }
    colours.set(String(colour).toLowerCase(), canvas);
    if (colour[0] === '#') colours.set(rgb(colour)[0], canvas);
  }

  function loadCanvas(item) {
    if (pending.has(item.image) || canvases.has(item.image)) return;
    pending.add(item.image);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.key = 'door:' + item.image;
      canvases.set(item.image, canvas);
      pending.delete(item.image);
      window.ksRefresh?.();
    };
    image.onerror = () => pending.delete(item.image);
    image.src = ROOT + item.image;
  }

  function prepare(design) {
    colours.clear();
    if (!design || (design.kind !== 'interior-door' && design.kind !== 'exterior-door')) return;
    if (!catalog) {
      load().then(() => window.ksRefresh?.()).catch(() => {});
      return;
    }
    const o = design.custom16 || {};
    const item = find(o.doorWood) || (design.kind === 'interior-door' ? find(o.doorCore) : null);
    if (!item) return;
    if (o.paint) remember(o.paint, item);
    const wood = window.Doors?.woods?.[design.tone]?.[2];
    if (wood) remember(wood, item);
  }

  function canvas(colour) {
    return colours.get(String(colour || '').toLowerCase()) || null;
  }

  function apply(design, kind, svg) {
    if (kind !== 'interior-door' && kind !== 'exterior-door') return;
    const o = design?.custom16 || {};
    svg = svg || document.querySelector('#sk4');
    if (!svg || (!o.doorWood && !(kind === 'interior-door' && o.doorCore))) return;
    if (!catalog) {
      load().then(() => apply(design, kind, svg)).catch(() => {});
      return;
    }
    const item = find(o.doorWood) || (kind === 'interior-door' ? find(o.doorCore) : null);
    if (!item) return;
    const wood = window.Doors?.woods?.[design.tone]?.[2];
    const fills = [o.paint, wood].filter(Boolean);
    paint(svg, fills, item);
  }

  return { load, mount, find, title, line, apply, prepare, canvas };
})();
