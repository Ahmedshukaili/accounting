// Closet and kitchen calculators show the studio decor. Prices stay with the priced materials.
(() => {
  const host = document.getElementById('decorCalc');
  const data = JSON.parse(document.getElementById('data').textContent);
  const kind = data.kind;
  if (!host || (kind !== 'closet' && kind !== 'kitchen') || !window.Decor18) return;
  const english = () => document.documentElement.lang === 'en';
  const t = (ar, en) => english() ? en : ar;
  const stateKey = kind === 'kitchen' ? 'ks8-kitchen' : 'ks-wardrobe-v3';
  const read = key => { try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; } };
  const write = (key, value) => { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {} };

  const title = document.createElement('h3');
  title.textContent = t('اختر الخامة / اللون', 'Choose the decor');
  host.append(title);
  const parts = document.createElement('div');
  parts.className = 'decorParts18';
  host.append(parts);
  const keys = kind === 'kitchen'
    ? [['decor', 'السفليات', 'Base'], ['upperDecor', 'العلويات', 'Upper'], ['worktopDecor', 'سطح العمل', 'Worktop']]
    : [['decor', 'الخزانة', 'Wardrobe']];
  let part = 'decor';
  const buttons = keys.map(([key, ar, en]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = t(ar, en);
    button.onclick = () => { part = key; ui.refresh(); mark(); };
    parts.append(button);
    return [button, key];
  });
  if (keys.length === 1) parts.hidden = true;

  function current() {
    const drawing = read('ks4-' + kind);
    const state = read(stateKey) || {};
    return { ...(state.custom16 || {}), ...(drawing?.options16 || {}) };
  }
  function savedChoice(item) {
    return { source: item.source, code: item.code, texture: item.finish_texture, color: item.color };
  }
  function store(next) {
    const state = read(stateKey) || {};
    state.custom16 = { ...(state.custom16 || {}), ...next };
    if (!next.decor) delete state.custom16.decor;
    if (!next.upperDecor) delete state.custom16.upperDecor;
    if (!next.worktopDecor) delete state.custom16.worktopDecor;
    write(stateKey, state);
    const drawing = read('ks4-' + kind);
    if (drawing) {
      drawing.options16 = { ...(drawing.options16 || {}), ...state.custom16 };
      const lines = summary();
      if (lines && !String(drawing.summary || '').includes(lines)) drawing.summary = [drawing.summary, lines].filter(Boolean).join('\n');
      write('ks4-' + kind, drawing);
      const note = document.getElementById('attached-summary');
      if (note && drawing.summary) note.textContent = drawing.summary;
    }
    document.dispatchEvent(new Event('decor18'));
  }
  function summary() {
    const chosen = current();
    const lines = [];
    const add = (label, saved) => {
      if (!saved) return;
      const item = Decor18.find(saved);
      lines.push(Decor18.line(label, { ...saved, finish_texture: saved.texture, name: item?.name || '' }));
    };
    add(kind === 'kitchen' ? t('السفليات', 'Base') : t('الخزانة', 'Wardrobe'), chosen.decor);
    if (kind === 'kitchen') {
      add(t('العلويات', 'Upper'), chosen.upperDecor);
      add(t('سطح العمل', 'Worktop'), chosen.worktopDecor);
    }
    return lines.join('\n');
  }
  function mark() {
    const chosen = current();
    buttons.forEach(([button, key]) => {
      const names = keys.find(row => row[0] === key);
      const picked = Decor18.shortChoice(chosen[key]);
      button.replaceChildren();
      const name = document.createElement('strong');
      name.textContent = t(names[1], names[2]);
      const detail = document.createElement('small');
      detail.textContent = picked || t('لم تُختر عينة', 'No sample yet');
      button.append(name, detail);
      button.setAttribute('aria-pressed', part === key);
      button.setAttribute('aria-label', t(names[1], names[2]) + (picked ? ' · ' + picked : ''));
    });
  }
  const ui = Decor18.mount(host, kind, () => current()[part] || null, item => {
    const next = { ...current(), [part]: savedChoice(item) };
    if (part === 'decor') next.paint = item.color;
    if (part === 'upperDecor') next.upperPaint = item.color;
    store(next);
    ui.refresh();
    mark();
  });
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.textContent = t('أزل العينة', 'Remove the decor');
  clear.onclick = () => {
    const next = { ...current() };
    delete next[part];
    store(next);
    ui.refresh();
    mark();
  };
  host.append(clear);
  window.DecorCalc = {
    summary,
    saved() {
      const chosen = current();
      const out = {};
      for (const key of ['decor', 'upperDecor', 'worktopDecor', 'paint', 'upperPaint']) if (chosen[key]) out[key] = chosen[key];
      return out;
    },
    show() {
      const summaryBox = document.getElementById('summary');
      const text = summary();
      summaryBox?.querySelector('[data-decor18]')?.remove();
      if (!summaryBox || !text) return;
      const row = document.createElement('div');
      row.dataset.decor18 = '1';
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = t('العينة', 'Decor');
      dd.textContent = text;
      row.append(dt, dd);
      summaryBox.append(row);
    },
  };
  Decor18.load().then(() => { ui.refresh(); mark(); window.DecorCalc.show(); }).catch(() => {});
  mark();
  document.getElementById('language')?.addEventListener('click', () => setTimeout(() => location.reload(), 0));
})();
