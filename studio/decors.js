// Decor swatches for wardrobe and kitchen fronts. Prices stay in the calculator.
window.Decor18 = (() => {
  const ROOT = '/woodwork/assets/decors/';
  const SOURCES = {
    egger: ['إيجر', 'EGGER'],
    edc26: ['دانوب', 'Danoub MDF'],
    medad: ['مداد · إم دي إف إيراني', 'Medad · Iranian MDF'],
    hijazi: ['حجازي · إم دي إف تركي', 'Hijazi · Turkish MDF'],
  };
  const en = () => document.documentElement.lang === 'en';
  const t = (a, b) => en() ? b : a;
  let catalog = null;
  let loading = null;

  const worktop = item => /worktop/i.test(item.suggested_use || '');
  const label = item => {
    const texture = item.finish_texture ? ' ' + item.finish_texture : '';
    const name = (item.name || '').trim();
    return name ? `${item.code}${texture} — ${name}` : `${item.code}${texture}`;
  };
  const sourceName = source => t(...(SOURCES[source] || [source, source]));
  const line = (part, item) => `${part} · ${sourceName(item.source)} · ${label(item)}`;

  function load() {
    if (catalog) return Promise.resolve(catalog);
    if (!loading) loading = fetch(ROOT + 'catalog.json', { credentials: 'same-origin' })
      .then(r => { if (!r.ok) throw Error('catalog'); return r.json(); })
      .then(rows => { catalog = rows; return rows; });
    return loading;
  }

  function allowed(item, kind) {
    if (kind === 'kitchen') return true;
    return kind === 'closet' && !worktop(item);
  }

  function dedupe(rows) {
    const best = new Map();
    for (const row of rows) {
      const key = row.code + '\n' + row.finish_texture;
      const prev = best.get(key);
      if (!prev || row.width * row.height > prev.width * prev.height) best.set(key, row);
    }
    return [...best.values()];
  }

  function mount(box, kind, chosen, onPick) {
    const wrap = document.createElement('div');
    wrap.className = 'decor18';
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = t('بحث بالكود أو الاسم', 'Search by code or name');
    search.setAttribute('aria-label', search.placeholder);
    const filters = document.createElement('div');
    filters.className = 'decorSources18';
    const category = document.createElement('select');
    category.setAttribute('aria-label', t('الفئة', 'Category'));
    const grid = document.createElement('div');
    grid.className = 'decorGrid18';
    const note = document.createElement('small');
    note.className = 'hint16';
    note.textContent = t('الألوان تقريبية وقد تختلف عن العينة الفعلية', 'Colours are approximate and may differ from the actual sample');
    const status = document.createElement('output');
    status.className = 'decorStatus18';
    wrap.append(search, filters, category, grid, status, note);
    box.append(wrap);

    let source = '';
    const buttons = [['', t('الكل', 'All')], ...Object.keys(SOURCES).map(id => [id, sourceName(id)])];
    for (const [id, title] of buttons) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = title;
      b.dataset.source = id;
      b.onclick = () => { source = id; draw(); };
      filters.append(b);
    }

    function draw() {
      if (!catalog) return;
      const q = search.value.trim().toLowerCase();
      let rows = catalog.filter(item => allowed(item, kind));
      if (source) rows = rows.filter(item => item.source === source);
      else rows = dedupe(rows);
      const cats = [...new Set(rows.map(item => item.category).filter(Boolean))].sort();
      const keep = category.value;
      category.replaceChildren(new Option(t('كل الفئات', 'All categories'), ''));
      for (const name of cats) category.add(new Option(name, name));
      category.value = cats.includes(keep) ? keep : '';
      if (category.value) rows = rows.filter(item => item.category === category.value);
      if (q) rows = rows.filter(item => (item.code + ' ' + item.name + ' ' + item.finish_texture).toLowerCase().includes(q));
      filters.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.source === source));
      grid.replaceChildren();
      const current = chosen();
      for (const item of rows) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'decorCard18';
        const img = document.createElement('img');
        img.src = ROOT + item.image;
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.width = 74;
        img.height = 96;
        const cap = document.createElement('span');
        cap.textContent = label(item);
        const src = document.createElement('small');
        src.textContent = sourceName(item.source) + (worktop(item) ? ' · ' + t('سطح عمل', 'Worktop') : '');
        b.append(img, cap, src);
        b.title = label(item);
        const on = current && current.source === item.source && current.code === item.code && current.texture === item.finish_texture;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.onclick = () => onPick(item);
        grid.append(b);
      }
      status.textContent = current
        ? line(t('المختار', 'Selected'), { ...current, finish_texture: current.texture, name: current.name })
        : t('لم تُختر عينة بعد', 'No decor selected yet');
      if (!rows.length) status.textContent = t('لا توجد عينة مطابقة', 'No matching decor');
    }

    search.oninput = draw;
    category.onchange = draw;
    load().then(draw).catch(() => { status.textContent = t('تعذّر تحميل العينات', 'The decor samples could not be loaded'); });
    return { refresh: draw };
  }

  function rgb(hex) {
    const n = hex.slice(1).match(/../g).map(v => parseInt(v, 16));
    return [`rgb(${n.join(',')})`, `rgb(${n.join(', ')})`, hex.toLowerCase()];
  }

  function find(saved) {
    if (!catalog || !saved) return null;
    return catalog.find(row => row.source === saved.source && row.code === saved.code && row.finish_texture === saved.texture) || null;
  }

  function paint(svg, fill, item, id) {
    if (!svg || !item || !fill) return;
    let defs = svg.querySelector('defs');
    if (!defs) {
      defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      svg.prepend(defs);
    }
    let pattern = svg.querySelector('[id="' + id + '"]');
    if (!pattern) {
      pattern = document.createElementNS('http://www.w3.org/2000/svg', 'pattern');
      pattern.id = id;
      pattern.setAttribute('patternUnits', 'userSpaceOnUse');
      pattern.setAttribute('width', '36');
      pattern.setAttribute('height', '72');
      const image = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      image.setAttribute('href', ROOT + item.image);
      image.setAttribute('width', '36');
      image.setAttribute('height', '72');
      image.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      // Catalogue crops are sometimes wider than they are tall. Turn those so the grain stays vertical on a door.
      if (item.width > item.height) image.setAttribute('transform', 'rotate(90 18 36)');
      pattern.append(image);
      defs.append(pattern);
    }
    const want = new Set(rgb(fill));
    // Stone colours are swapped for a sample pattern before the decor is applied.
    if (fill.startsWith('#')) want.add('url(#sketch' + fill.slice(1).toLowerCase() + ')');
    svg.querySelectorAll('[fill]').forEach(el => {
      const value = (el.getAttribute('fill') || '').trim().toLowerCase();
      if (want.has(value)) el.setAttribute('fill', 'url(#' + id + ')');
    });
  }

  function apply(design, kind, svg) {
    const o = design?.custom16;
    svg = svg || document.querySelector(kind === 'closet' ? '#cabinet' : '#sk4');
    if (!o || !svg) return;
    if (!catalog) {
      load().then(() => apply(design, kind, svg)).catch(() => {});
      return;
    }
    const base = find(o.decor);
    if (base && o.paint) paint(svg, o.paint, base, 'decor18-base');
    if (kind === 'kitchen') {
      const upper = find(o.upperDecor);
      if (upper && o.upperPaint) paint(svg, o.upperPaint, upper, 'decor18-upper');
      const top = find(o.worktopDecor);
      const stone = window.Mat6?.stones?.[design.stone]?.[2];
      if (top && stone) paint(svg, stone, top, 'decor18-top');
    }
  }

  async function inline(svg) {
    const images = [...(svg?.querySelectorAll('image') || [])];
    await Promise.all(images.map(async el => {
      const href = el.getAttribute('href') || el.getAttribute('xlink:href');
      if (!href || href.startsWith('data:')) return;
      const blob = await fetch(href, { credentials: 'same-origin' }).then(r => { if (!r.ok) throw Error('swatch'); return r.blob(); });
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      el.setAttribute('href', data);
    }));
  }

  return { load, mount, label, line, sourceName, apply, inline, find, worktop, SOURCES };
})();
