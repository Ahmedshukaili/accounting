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

  function mount(box, kind, chosen, onPick) {
    const wrap = document.createElement('div');
    wrap.className = 'doorPick18';
    const woodGrid = document.createElement('div');
    woodGrid.className = 'decorGrid18';
    const coreGrid = document.createElement('div');
    coreGrid.className = 'decorGrid18';
    const woodStatus = document.createElement('output');
    woodStatus.className = 'decorStatus18';
    const coreStatus = document.createElement('output');
    coreStatus.className = 'decorStatus18';
    const note = document.createElement('small');
    note.className = 'hint16';
    note.textContent = t('العينات توضيحية وقد تختلف درجات اللون والعروق', 'Samples are illustrative. Colour and grain may differ');
    const woodTitle = document.createElement('strong');
    woodTitle.textContent = t('نوع الخشب', 'Wood type');
    wrap.append(woodTitle, woodGrid, woodStatus);
    if (kind === 'interior-door') {
      const coreTitle = document.createElement('strong');
      coreTitle.textContent = t('الحشوة / اللوح', 'Core / board');
      wrap.append(coreTitle, coreGrid, coreStatus);
    }
    wrap.append(note);
    box.append(wrap);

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
      cap.textContent = item.name_ar;
      const sub = document.createElement('small');
      sub.textContent = item.name_en;
      b.append(img, cap, sub);
      b.title = title(item);
      b.setAttribute('aria-pressed', selected === item.code ? 'true' : 'false');
      b.onclick = () => onPick(item);
      grid.append(b);
    }

    function draw() {
      if (!catalog) return;
      const saved = chosen();
      woodGrid.replaceChildren();
      coreGrid.replaceChildren();
      for (const item of catalog) {
        if (item.kind === 'wood') card(item, saved.wood, woodGrid);
        else if (kind === 'interior-door') card(item, saved.core, coreGrid);
      }
      const wood = find(saved.wood);
      const core = find(saved.core);
      woodStatus.textContent = wood ? line(t('نوع الخشب', 'Wood type'), wood) : t('لم يُختر خشب بعد', 'No wood selected yet');
      coreStatus.textContent = core ? line(t('الحشوة / اللوح', 'Core / board'), core) : t('لم تُختر حشوة بعد', 'No core selected yet');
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

  return { load, mount, find, title, line, apply };
})();
