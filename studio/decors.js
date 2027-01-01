// Decor swatches for wardrobe and kitchen fronts. Prices stay in the calculator.
window.Decor18 = (() => {
  const ROOT = '/woodwork/assets/decors/';
  const SOURCES = {
    egger: ['إيجر', 'EGGER'],
    edc26: ['دانوب', 'Danoub MDF'],
    medad: ['مداد · إم دي إف إيراني', 'Medad · Iranian MDF'],
    hijazi: ['حجازي · إم دي إف تركي', 'Hijazi · Turkish MDF'],
  };
  const CATEGORIES = {
    'Coloured Core Laminate': ['صفائح بقلب ملوّن', 'Coloured Core Laminate'],
    'Coloured Core Laminates / Accent & Endgrain Edging': ['صفائح بقلب ملوّن وحواف', 'Coloured Core Laminates / Accent & Endgrain Edging'],
    'Fantasy Colors': ['ألوان خيالية', 'Fantasy Colors'],
    'Feelwood Woodgrain Reproductions': ['تقليد خشب فيلوود', 'Feelwood Woodgrain Reproductions'],
    'Laminates with Coloured Core': ['صفائح بقلب ملوّن', 'Laminates with Coloured Core'],
    'Material Reproductions': ['تقليد الخامات', 'Material Reproductions'],
    'Material Reproductions / Compact & Door-size Laminates': ['تقليد الخامات والألواح المدمجة', 'Material Reproductions / Compact & Door-size Laminates'],
    'Medad catalogue': ['كتالوج مداد', 'Medad catalogue'],
    'PerfectSense Lacquered Boards': ['ألواح بيرفكت سينس مطلية', 'PerfectSense Lacquered Boards'],
    'PerfectSense Premium': ['بيرفكت سينس فاخر', 'PerfectSense Premium'],
    'Uni Colors': ['ألوان موحّدة', 'Uni Colors'],
    'White tones & Uni colours': ['درجات الأبيض والألوان الموحّدة', 'White tones & Uni colours'],
    'Whites & Uni colours': ['الأبيض والألوان الموحّدة', 'Whites & Uni colours'],
    'Wood Colors': ['ألوان الخشب', 'Wood Colors'],
    'Wood Reproductions': ['تقليد الخشب', 'Wood Reproductions'],
    'Worktops': ['أسطح العمل', 'Worktops'],
  };
  const en = () => document.documentElement.lang === 'en';
  const t = (a, b) => en() ? b : a;
  let catalog = null;
  let loading = null;

  const worktop = item => /worktop/i.test(item.suggested_use || '');
  const textureOf = item => item.finish_texture || item.texture || '';
  const nameOf = item => (item.name || '').trim();
  const label = item => {
    const texture = textureOf(item) ? ' ' + textureOf(item) : '';
    const name = nameOf(item);
    return name ? `${item.code}${texture} — ${name}` : `${item.code}${texture}`;
  };
  const sourceName = source => t(...(SOURCES[source] || [source, source]));
  const categoryName = category => {
    const pair = CATEGORIES[category];
    return pair ? t(...pair) : category;
  };
  const line = (part, item) => `${part} · ${sourceName(item.source)} · ${label(item)}`;
  const shortChoice = saved => {
    if (!saved) return '';
    const item = find(saved) || { ...saved, finish_texture: saved.texture, name: saved.name };
    return `${sourceName(item.source)} · ${label(item)}`;
  };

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

  function fillChosen(box, saved) {
    box.replaceChildren();
    if (!saved) {
      box.textContent = t('لم تُختر عينة بعد', 'No decor selected yet');
      return;
    }
    const item = find(saved);
    const view = item || { ...saved, finish_texture: saved.texture, name: saved.name, image: '' };
    if (item) {
      const img = document.createElement('img');
      img.src = ROOT + item.image;
      img.alt = '';
      img.width = 56;
      img.height = 72;
      box.append(img);
    }
    const text = document.createElement('div');
    const source = document.createElement('strong');
    source.textContent = sourceName(view.source);
    const code = document.createElement('span');
    code.textContent = view.code + (textureOf(view) ? ' · ' + textureOf(view) : '');
    text.append(source, code);
    if (nameOf(view)) {
      const name = document.createElement('small');
      name.textContent = nameOf(view);
      text.append(name);
    }
    box.append(text);
  }

  function mount(box, kind, chosen, onPick) {
    const wrap = document.createElement('div');
    wrap.className = 'decor18';
    const chosenBox = document.createElement('div');
    chosenBox.className = 'decorChosen18';
    chosenBox.setAttribute('aria-live', 'polite');
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = t('بحث بالكود أو الاسم', 'Search by code or name');
    search.setAttribute('aria-label', search.placeholder);
    const filters = document.createElement('div');
    filters.className = 'decorSources18';
    const category = document.createElement('select');
    category.setAttribute('aria-label', t('الفئة', 'Category'));
    const count = document.createElement('p');
    count.className = 'decorCount18';
    const grid = document.createElement('div');
    grid.className = 'decorGrid18';
    const note = document.createElement('small');
    note.className = 'hint16';
    note.textContent = t('الألوان تقريبية وقد تختلف عن العينة الفعلية', 'Colours are approximate and may differ from the actual sample');
    const status = document.createElement('output');
    status.className = 'decorStatus18';
    wrap.append(chosenBox, search, filters, category, count, grid, status, note);
    box.append(wrap);

    let source = '';
    let shown = '';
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
      for (const name of cats) category.add(new Option(categoryName(name), name));
      category.value = cats.includes(keep) ? keep : '';
      if (category.value) rows = rows.filter(item => item.category === category.value);
      if (q) rows = rows.filter(item => (item.code + ' ' + item.name + ' ' + item.finish_texture).toLowerCase().includes(q));
      filters.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.source === source));
      grid.replaceChildren();
      const current = chosen();
      fillChosen(chosenBox, current);
      let selected = null;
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
        cap.textContent = item.code + (item.finish_texture ? ' · ' + item.finish_texture : '');
        const src = document.createElement('small');
        src.textContent = sourceName(item.source) + (worktop(item) ? ' · ' + t('سطح عمل', 'Worktop') : '');
        b.append(img, cap);
        if (nameOf(item)) {
          const named = document.createElement('small');
          named.className = 'decorName18';
          named.textContent = nameOf(item);
          b.append(named);
        }
        b.append(src);
        b.title = label(item);
        const on = current && current.source === item.source && current.code === item.code && current.texture === item.finish_texture;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) {
          b.classList.add('isSelected18');
          selected = b;
        }
        b.onclick = () => onPick(item);
        grid.append(b);
      }
      count.textContent = t(rows.length + ' عينة مطابقة', rows.length + ' matching samples');
      status.textContent = rows.length ? '' : t('لا توجد عينة مطابقة', 'No matching decor');
      const key = current ? current.source + '|' + current.code + '|' + current.texture : '';
      if (selected && key && key !== shown) {
        shown = key;
        requestAnimationFrame(() => selected.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
      }
      if (!key) shown = '';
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
      // Turn the swatch when its grain runs across the door, including crops that are already taller than they are wide.
      if (item.turn) image.setAttribute('transform', 'rotate(90 18 36)');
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
      const turn = !!item.turn;
      const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round((turn ? image.naturalHeight : image.naturalWidth) * scale));
      canvas.height = Math.max(1, Math.round((turn ? image.naturalWidth : image.naturalHeight) * scale));
      const ctx = canvas.getContext('2d');
      if (turn) {
        ctx.translate(canvas.width, 0);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(image, 0, 0, canvas.height, canvas.width);
      } else ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.key = item.image + (turn ? ':turn' : '');
      canvases.set(item.image, canvas);
      pending.delete(item.image);
      window.ksRefresh?.();
    };
    image.onerror = () => pending.delete(item.image);
    image.src = ROOT + item.image;
  }

  function prepare(design) {
    colours.clear();
    if (!design) return;
    if (!catalog) {
      load().then(() => window.ksRefresh?.()).catch(() => {});
      return;
    }
    const o = design.custom16 || {};
    const base = find(o.decor);
    if (base && o.paint) remember(o.paint, base);
    if (design.kind === 'kitchen') {
      const upper = find(o.upperDecor);
      if (upper && o.upperPaint) remember(o.upperPaint, upper);
      const top = find(o.worktopDecor);
      const stone = window.Mat6?.stones?.[design.stone]?.[2];
      if (top && stone) remember(stone, top);
    }
  }

  function canvas(colour) {
    return colours.get(String(colour || '').toLowerCase()) || null;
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

  return { load, mount, label, line, sourceName, categoryName, shortChoice, apply, inline, find, worktop, prepare, canvas, SOURCES };
})();
