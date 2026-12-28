// Deploys to /assets/design/settings.js, after materials.js and doors.js and before plan.js.
// Applies the shared settings that studio.php embeds: names, limits, defaults and hidden finishes.
// Without them, as in the static test page, the studio keeps its built-in values.
(() => {
  let data = null;
  try { data = JSON.parse(document.getElementById('shared18').textContent); } catch {}
  const FIELDS = {
    closet: { w: 'length', w2: 'length2', w3: 'length3', h: 'height' },
    kitchen: { w: 'length', b: 'length2', c: 'length3', h: 'height', il: 'island_length', iw: 'island_width' },
    'interior-door': { w: 'width', h: 'height' }, 'exterior-door': { w: 'width', h: 'height' },
  };
  const range = (kind, field) => data?.limits?.[kind]?.[FIELDS[kind]?.[field]];
  for (const [list, rows] of [['woods', Mat6.woods], ['stones', Mat6.stones], ['doors', Doors.woods]]) {
    for (const [i, pair] of Object.entries(data?.names?.[list] || {})) if (rows[i]) [rows[i][0], rows[i][1]] = pair;
  }
  const style = document.createElement('style');
  style.textContent = '.gone18{display:none!important}';
  document.head.append(style);
  const gone = (kind, key, row) => !!data?.hidden?.[kind]?.[key === 'upper' ? 'tone' : key]?.includes((key === 'stone' ? Mat6.stones : kind.endsWith('door') ? Doors.woods : Mat6.woods).indexOf(row));
  window.Shared18 = {
    mark: data?.mark,
    /** A new design: the saved layout and depth, with sizes inside the limits. */
    start(kind, design) {
      const first = data?.defaults?.[kind] || {};
      if (first.shape) design.shape = kind === 'kitchen' ? ['straight', 'L', 'U'].indexOf(first.shape) : first.shape;
      if (first.depth) design.depth = first.depth;
      for (const field in FIELDS[kind]) {
        const limit = range(kind, field);
        if (limit) design[field] = Math.min(limit[1], Math.max(limit[0], design[field]));
      }
      return design;
    },
    /** Limits for one field. A saved design outside new limits stays valid at its own size. */
    limits(kind, field, min, max, now) {
      const limit = range(kind, field) || [min, max];
      return [Math.max(min, Math.min(limit[0], now ?? limit[0])), Math.min(max, Math.max(limit[1], now ?? limit[1]))];
    },
    closet(model) {
      for (const field in FIELDS.closet) {
        const input = document.getElementById(field);
        [input.min, input.max] = this.limits('closet', field, field === 'h' ? 150 : 100, field === 'h' ? 340 : 450, model[field]);
      }
      [...document.getElementById('samples').children].forEach((button, i) => button.classList.toggle('gone18', i !== model.tone && gone('closet', 'tone', this.tones?.[i])));
    },
    gallery(form, kind) {
      for (const key of ['tone', 'upper', 'stone']) {
        const select = form.elements[key];
        if (!select) continue;
        const rows = key === 'stone' ? Mat6.stones : kind.endsWith('door') ? Doors.woods : Mat6.woods;
        const buttons = select.parentElement.nextElementSibling?.querySelectorAll('.matGrid button') || [];
        rows.forEach((row, i) => {
          const off = i !== +select.value && gone(kind, key, row);
          buttons[i]?.classList.toggle('gone18', off);
          select.options[i].hidden = off;
        });
      }
    },
    sizes() {
      return ['w', 'h'].map(id => { const input = document.getElementById(id); return input.min + '–' + input.max; });
    },
  };
})();
