// Deploys to /assets/calculator.js. The page sends choices; the server works out every price.
(() => {
const $ = id => document.getElementById(id);
const data = JSON.parse($('data').textContent);
const { kind, limits, names, items, groups, studio } = data;
const form = $('calculator');
const kitchen = kind === 'kitchen', closet = kind === 'closet', interior = kind === 'interior-door', exterior = kind === 'exterior-door';
const box = kitchen || closet;
const SHAPES = ['straight', 'L', 'U'];
const SHAPE_NAMES = { straight: ['مستقيم', 'Straight'], L: ['L', 'L'], U: ['U', 'U'] };
const TYPE_NAMES = { normal: ['مفصلي', 'Hinged'], sliding: ['سحّاب', 'Sliding'], folding: ['قابل للطي', 'Folding'] };
const STATE_KEY = { closet: 'ks-wardrobe-v3', kitchen: 'ks8-kitchen' }[kind] || 'door7-' + kind;
const DRAFT = 'calculator-' + kind;
const english = () => document.documentElement.lang === 'en';
const tr = (ar, en) => english() ? en : ar;
const pick = pair => pair[english() ? 1 : 0];
const store = {
  get(key) { try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; } },
  set(key, value) { try { sessionStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
  drop(key) { try { sessionStorage.removeItem(key); } catch {} },
};
let step = 1, reached = 1, busy = false, attached = null, handled = 0, sent = null, saved = null, price = null;

/* ---- Reading the form ---- */

const clean = text => {
  let value = String(text).trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/٫/g, '.').replace(/٬/g, '');
  value = /^\d{1,3}(,\d{3})+$/.test(value) ? value.replace(/,/g, '') : value.replace(',', '.');
  return value;
};
const radios = name => [...form.querySelectorAll('[name="' + name + '"]')];
const chosen = name => radios(name).find(input => input.checked)?.value ?? '';
const many = name => radios(name).filter(input => input.checked && !input.disabled).map(input => input.value);
const choose = (name, value) => {
  let found = false;
  for (const input of radios(name)) { input.checked = input.value === String(value); found ||= input.checked; }
  return found;
};
const unit = () => chosen('unit');
const typed = name => clean($(name)?.value ?? '');
const SIZE_FIELDS = Object.keys(limits);
/** Centimetres, or NaN. */
const cm = name => {
  const value = typed(name);
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(value)) return NaN;
  return name === 'doors' || unit() === 'cm' ? +value : Math.round(+value * 1e5) / 1e3;
};
const show = (value, name) => String(name === 'doors' || unit() === 'cm' ? Math.round(value * 1e3) / 1e3 : Math.round(value * 1e3) / 1e5);
const setSize = (name, value) => { if ($(name)) $(name).value = show(value, name); };
const itemOf = (field, key) => items[field]?.find(item => item.key === key);
/** The standard door size in use, which replaces the typed width and height. */
const standard = () => {
  const item = interior ? itemOf('size', chosen('size')) : null;
  return item && item.key !== 'custom' && item.width > 0 && item.height > 0 ? item : null;
};
const doorSize = name => standard() ? standard()[name] * 100 : cm(name);
const visible = name => !form.querySelector('[data-field="' + name + '"]')?.hidden;
const sizeName = name => pick(names[name === 'length2' && chosen('shape') === 'U' && names.length2U ? 'length2U' : name]);

function read() {
  const input = { unit: unit() };
  for (const name of SIZE_FIELDS) if (visible(name)) input[name] = typed(name);
  for (const name of ['shape', 'depth', 'island', 'door', 'type', 'leaves']) if (radios(name).length && visible(name)) input[name] = chosen(name);
  for (const field in groups) if (visible(field)) input[field] = groups[field].many ? many(field) : chosen(field);
  const fittings = drawnFittings();
  if (fittings) input.studio = fittings;
  return input;
}
/** What the attached drawing has, counted by the studio: { fitting: quantity }. */
function drawnFittings() {
  const design = attached && store.get('ks4-' + kind);
  return design && design.time === attached ? design.extras || null : null;
}
/** An option the drawing already has is priced from the drawing, so its card is only shown as counted. */
function markDrawn() {
  const counts = drawnFittings() || {};
  const drawn = new Set(Object.keys(data.links).filter(key => counts[key] > 0).map(key => data.links[key].join('|')));
  for (const field in groups) {
    if (!groups[field].many) continue;
    for (const input of radios(field)) {
      const on = drawn.has(field + '|' + input.value), card = input.closest('.card');
      input.disabled = on;
      card.classList.toggle('drawn', on);
      card.querySelector('.from-drawing')?.remove();
      if (!on) continue;
      const tag = document.createElement('small');
      tag.className = 'from-drawing'; tag.textContent = tr('محسوب من رسم الاستوديو', 'Counted from the studio drawing');
      card.querySelector('.text').append(tag);
    }
  }
}

/** Same offers as calculatorLeaves() on the server. */
function leafOffers() {
  const width = doorSize('width') / 100;
  if (!(width > 0)) return [];
  if (exterior) return width < 1.6 ? [] : width < 1.8 ? [1, 1.5] : width === 1.8 ? [1, 1.5, 2] : [1, 2];
  if (chosen('type') === 'sliding') return [1, 2];
  if (!(width > 1.2)) return [];
  const most = Math.min(6, Math.max(2, Math.ceil(width / 0.9)));
  return Array.from({ length: most - 1 }, (_, i) => i + 2);
}
function leafSuggestion() {
  const width = doorSize('width') / 100;
  if (exterior) return width < 1.8 ? 1.5 : 2;
  if (chosen('type') === 'sliding') return width > 1.2 ? 2 : 1;
  return Math.max(...leafOffers());
}

/* ---- Showing the right fields ---- */

function toggle(name, on) {
  const field = form.querySelector('[data-field="' + name + '"]');
  if (field) field.hidden = !on;
}
function sync() {
  const shape = chosen('shape');
  if (box) {
    toggle('length2', shape !== 'straight');
    toggle('length3', shape === 'U');
    $('length2').closest('.size').querySelector('label').textContent = sizeName('length2');
  }
  if (kitchen) for (const name of ['island_length', 'island_width']) toggle(name, chosen('island') === '1');
  if (closet) for (const name of ['doors', 'glass']) toggle(name, chosen('door') === 'glass');
  if (interior) {
    const free = !standard() && (chosen('size') !== '' || !items.size);
    toggle('width', free); toggle('height', free);
    const folding = radios('type').find(input => input.value === 'folding');
    folding.disabled = !(doorSize('width') > 120);
    folding.parentElement.title = folding.disabled ? tr('متاح لعرض أكبر من 120 سم', 'Available above 120 cm wide') : '';
    if (folding.checked && folding.disabled) choose('type', 'normal');
  }
  if (!box) {
    const offers = leafOffers();
    toggle('leaves', offers.length > 0);
    for (const input of radios('leaves')) input.parentElement.hidden = !offers.includes(+input.value);
    if (offers.length && !offers.includes(+chosen('leaves'))) choose('leaves', leafSuggestion());
  }
  for (const name of SIZE_FIELDS) {
    const field = form.querySelector('.size[data-field="' + name + '"]');
    const [min, max] = limits[name];
    const suffix = name === 'doors' ? '' : ' ' + (unit() === 'cm' ? tr('سم', 'cm') : tr('م', 'm'));
    field.querySelector('.hint').textContent = tr(`من ${show(min, name)} إلى ${show(max, name)}`, `${show(min, name)} to ${show(max, name)}`) + suffix;
    const tag = field.querySelector('.unit');
    if (tag) tag.textContent = suffix.trim();
  }
  draw();
}

/* ---- Errors ---- */

function mark(name, message, fix) {
  const field = document.querySelector('[data-field="' + name + '"]');
  if (!field) return;
  field.classList.toggle('bad', !!message);
  const place = field.querySelector('.error');
  // Leaving the field checks it again. Replacing the same message would drop the click on its button.
  const shown = message ? message + (fix ? fix.label : '') : '';
  if (place.dataset.shown === shown && !place.hidden) return;
  place.dataset.shown = shown;
  place.hidden = !message;
  place.textContent = message || '';
  for (const input of field.querySelectorAll('input')) message ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid');
  if (fix) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = tr('اجعلها ', 'Use ') + fix.label;
    button.onclick = () => { $(name).value = fix.value; mark(name); changed(); $(name).focus(); };
    place.append(button);
  }
}
function sizeProblem(name) {
  const value = typed(name), size = cm(name), [min, max] = limits[name], label = sizeName(name);
  if (value === '') return [tr(`أدخل ${label}`, `Enter the ${label.toLowerCase()}`)];
  if (Number.isNaN(size)) return [tr('اكتب رقماً فقط، مثل 360 أو 2.4', 'Use numbers only, such as 360 or 2.4')];
  if (name === 'doors' && !Number.isInteger(size)) return [tr('اكتب عدداً صحيحاً', 'Use a whole number')];
  if (size >= min - 1e-7 && size <= max + 1e-7) return null;
  const suffix = name === 'doors' ? '' : ' ' + (unit() === 'cm' ? tr('سم', 'cm') : tr('م', 'm'));
  const message = tr(`${label} يجب أن يكون بين ${show(min, name)} و${show(max, name)}${suffix}`, `${label} must be between ${show(min, name)} and ${show(max, name)}${suffix}`);
  // 3.6 typed as centimetres, or 360 typed as metres.
  const other = unit() === 'cm' ? size * 100 : size / 100;
  if (name !== 'doors' && other >= min && other <= max) return [message + '. ' + (unit() === 'cm' ? tr('يبدو أنك كتبتها بالمتر.', 'It looks like metres.') : tr('يبدو أنك كتبتها بالسنتيمتر.', 'It looks like centimetres.')), { value: show(other, name), label: show(other, name) + suffix }];
  return [message];
}
function check(at) {
  let first = null;
  const fail = (name, problem) => { mark(name, ...(problem || [])); if (problem && !first) first = name; };
  if (at === 1) {
    if (interior) fail('size', items.size && chosen('size') ? null : [tr('اختر مقاساً', 'Choose a size')]);
    for (const name of SIZE_FIELDS) fail(name, visible(name) ? sizeProblem(name) : null);
  }
  for (const field in groups) {
    if (groups[field].step !== at || groups[field].many || field === 'size') continue;
    fail(field, !visible(field) || chosen(field) ? null : [tr(`اختر ${groups[field].title[0]}`, `Choose the ${groups[field].title[1].toLowerCase()}`)]);
  }
  if (first) focusField(first);
  return !first;
}
function focusField(name) {
  const field = document.querySelector('[data-field="' + name + '"]');
  const input = field?.querySelector('input:not(:disabled)');
  input?.focus({ preventScroll: true });
  field?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
const stepOf = name => groups[name]?.step || 1;

/* ---- Steps ---- */

function render() {
  for (const part of form.querySelectorAll('.step')) part.hidden = +part.dataset.step !== step;
  for (const button of document.querySelectorAll('[data-go]')) {
    const at = +button.dataset.go;
    button.disabled = busy || at > reached;
    button.classList.toggle('done', at < reached && at !== step);
    at === step ? button.setAttribute('aria-current', 'step') : button.removeAttribute('aria-current');
  }
  $('back').hidden = step === 1;
  $('back').disabled = busy;
  const next = $('next');
  next.disabled = busy;
  next.hidden = step === 4 && (!!saved || !price);
  next.textContent = step === 4 ? tr('احفظ العرض', 'Save the quote') : step === 3 ? tr('اعرض النتيجة', 'Show the result') : tr('التالي', 'Next');
  $('after').hidden = !(step === 4 && saved);
}
function go(to, focus = true) {
  if (busy) return;
  for (let at = step; at < to; at++) {
    if (at < 4 && !check(at)) {
      // A step skipped over may be the one with the problem.
      if (at !== step) { step = at; render(); check(at); }
      return;
    }
  }
  step = to;
  reached = Math.max(reached, to);
  render();
  if (focus) {
    form.querySelector('.step:not([hidden]) h2').focus({ preventScroll: true });
    document.querySelector('.panel').scrollIntoView({ block: 'start' });
  }
  if (step === 4) finish();
  keep();
}
function changed() {
  // A result belongs to the choices it was worked out from.
  if (reached === 4 && step !== 4) reached = 3;
  sync(); keep(); renderAttached();
}
function keep() {
  store.set(DRAFT, { uid: data.uid, input: read(), all: rawValues(), handled, attached, sent, saved });
}
/** Every field, also the ones hidden now, so switching a shape back keeps its lengths. */
function rawValues() {
  const values = {};
  for (const name of SIZE_FIELDS) values[name] = $(name).value;
  return values;
}

/* ---- Result ---- */

async function post(url, body, type) {
  const answer = await fetch(url, { method: 'POST', headers: { 'Content-Type': type }, body });
  let reply = null;
  try { reply = await answer.json(); } catch {}
  if (answer.status === 403) return { success: false, code: 'signed_out' };
  return reply || { success: false };
}
function say(text, link) {
  $('status').textContent = text;
  if (link) {
    const a = document.createElement('a');
    a.href = '../login.php'; a.className = 'button'; a.style.marginInlineStart = '12px';
    a.textContent = tr('سجّل الدخول', 'Sign in');
    $('status').append(a);
  }
}
const money = amount => amount.toLocaleString('en', { maximumFractionDigits: 0 });
function showPrice() {
  const result = $('result');
  result.replaceChildren();
  if (!price) return;
  const rial = tr('ر.ع', 'OMR');
  const list = document.createElement('dl');
  for (const line of price.lines) {
    const row = document.createElement('div'), name = document.createElement('dt'), amount = document.createElement('dd');
    name.textContent = pick([line.ar, line.en]);
    if (line.amount === null) {
      row.className = 'names';
      const names = document.createElement('small');
      names.textContent = pick(line.names); name.append(names);
    }
    amount.textContent = line.amount === null ? pick(line.note) : money(line.amount) + ' ' + rial;
    row.append(name, amount); list.append(row);
  }
  if (price.lines.length) result.append(list);
  const total = document.createElement('p');
  if (price.total === null) {
    total.textContent = tr('سيتم إرسال العرض إليك بعد المراجعة', 'We will send you the quote after review');
  } else {
    total.className = 'total';
    const amount = document.createElement('strong');
    amount.textContent = money(price.total) + ' ' + rial;
    total.append(tr('الإجمالي التقديري', 'Estimated total'), amount);
  }
  result.append(total);
  if (price.total !== null) {
    const fine = document.createElement('p');
    fine.className = 'fine';
    fine.textContent = tr('السعر تقديري، ويُؤكد بعد المعاينة.', 'This is an estimate. We confirm it after a site visit.')
      + (price.lines.some(line => line.state === 'open') ? tr(' الإجمالي لا يشمل التجهيزات التي يُحدد سعرها بعد المراجعة.', ' The total leaves out the fittings we price after review.') : '');
    result.append(fine);
  }
}
const fingerprint = input => JSON.stringify([input, attached, $('customer_name').value.trim(), clean($('customer_phone').value)]);
function setBusy(on) { busy = on; $('result').setAttribute('aria-busy', on); render(); }

async function finish() {
  const input = read(), print = fingerprint(input);
  if (saved && saved.print === print && price) { showSaved(); return; }
  if (saved?.print !== print) saved = null;
  price = null;
  $('result').textContent = tr('جارٍ حساب النتيجة…', 'Working out the result…');
  say('');
  setBusy(true);
  let reply;
  try { reply = await post('../handlers/calculator_price.php', JSON.stringify({ calculator: kind, input }), 'application/json'); } catch { reply = { success: false }; }
  setBusy(false);
  if (reply.errors) {
    const first = Object.keys(reply.errors)[0];
    step = stepOf(first); reached = step;
    render();
    for (const name in reply.errors) mark(name, pick(reply.errors[name]));
    focusField(first);
    return;
  }
  if (!reply.success) {
    $('result').textContent = reply.code === 'signed_out' ? tr('انتهت الجلسة. اختياراتك محفوظة في هذه الصفحة.', 'Your session has ended. Your choices are kept on this page.') : tr('تعذّر حساب النتيجة. تحقق من الاتصال ثم أعد المحاولة.', 'The result could not be worked out. Check your connection and try again.');
    if (reply.code === 'signed_out') say('', true);
    else {
      const again = document.createElement('button');
      again.type = 'button'; again.className = 'button main'; again.textContent = tr('أعد المحاولة', 'Try again'); again.onclick = finish;
      $('status').replaceChildren(again);
    }
    return;
  }
  price = { lines: reply.lines, total: reply.total };
  showPrice();
  render();
  if (saved) { showSaved(); return; }
  if (contactProblems(false)) say(tr('اكتب اسمك ورقم جوالك ثم احفظ العرض.', 'Enter your name and mobile number, then save the quote.'));
  else await save();
}
function contactProblems(display) {
  const name = $('customer_name').value.trim(), phone = clean($('customer_phone').value);
  const problems = {
    customer_name: name ? '' : tr('اكتب اسمك', 'Enter your name'),
    customer_phone: /^[79]\d{7}$/.test(phone) ? '' : tr('الرقم 8 أرقام ويبدأ بـ 9 أو 7', 'Use 8 digits starting with 9 or 7'),
  };
  if (display) {
    for (const field in problems) mark(field, problems[field]);
    const first = Object.keys(problems).find(field => problems[field]);
    if (first) focusField(first);
  }
  return !!(problems.customer_name || problems.customer_phone);
}
async function save() {
  if (contactProblems(true)) return;
  const input = read(), print = fingerprint(input);
  const drawing = attached && store.get('ks4-' + kind);
  const details = drawing?.time === attached && attached ? { _studio: { summary: drawing.summary, views: drawing.views } } : {};
  const decorSummary = window.DecorCalc?.summary();
  if (decorSummary) {
    const studio = details._studio || {};
    if (!String(studio.summary || '').includes(decorSummary)) studio.summary = [studio.summary, decorSummary].filter(Boolean).join('\n');
    details._studio = studio;
  }
  const body = new URLSearchParams({
    calculator: kind, input: JSON.stringify(input), work_type: { closet: 'cabinet', kitchen: 'kitchen' }[kind] || kind.replace('-', '_'),
    calculations: '[]', total_cost: '0', details: JSON.stringify(details), lang: english() ? 'en' : 'ar',
    customer_name: $('customer_name').value.trim(), customer_phone: clean($('customer_phone').value),
  });
  say(tr('جارٍ حفظ العرض…', 'Saving the quote…'));
  setBusy(true);
  let reply;
  try { reply = await post('../handlers/save_quotation.php', body.toString(), 'application/x-www-form-urlencoded; charset=UTF-8'); } catch { reply = { success: false }; }
  busy = false;
  if (reply.success) {
    saved = { print, reference: reply.reference || '', whatsapp: reply.whatsapp_link || '' };
    keep();
    showSaved();
  } else say(reply.message || tr('تعذّر حفظ العرض. تحقق من الاتصال ثم اضغط «احفظ العرض».', 'The quote was not saved. Check your connection, then press "Save the quote".'));
  setBusy(false);
}
function showSaved() {
  say(tr('حُفظ العرض. رقم المرجع: ', 'Quote saved. Reference: ') + saved.reference);
  $('pdf').href = '../../acounting/woodwork/generate_pdf.php?quote_ref=' + encodeURIComponent(saved.reference) + '&lang=' + (english() ? 'en' : 'ar');
  $('whatsapp').hidden = !saved.whatsapp;
  if (saved.whatsapp) $('whatsapp').href = saved.whatsapp;
  render();
}
$('send').onclick = async () => {
  if (!saved) return;
  $('send').disabled = true;
  let reply;
  try { reply = await post('../handlers/send_quote_email.php', new URLSearchParams({ quote_ref: saved.reference, message: $('message').value, lang: english() ? 'en' : 'ar' }).toString(), 'application/x-www-form-urlencoded; charset=UTF-8'); } catch { reply = {}; }
  $('send').disabled = false;
  if (reply.success) { $('mail').open = false; say(tr('أُرسل البريد إلى الإدارة. رقم المرجع: ', 'Email sent. Reference: ') + saved.reference); return; }
  say(reply.message || tr('تعذّر إرسال البريد.', 'The email was not sent.'));
  if (reply.mailto_link) {
    const a = document.createElement('a');
    a.className = 'button'; a.href = reply.mailto_link; a.textContent = tr('افتح تطبيق البريد', 'Open your mail app');
    a.style.marginInlineStart = '12px'; $('status').append(a);
  }
};
$('print').onclick = () => { $('live').open = true; print(); };

/* ---- Summary and sketch ---- */

function measure(name) {
  const size = ['width', 'height'].includes(name) && !box ? doorSize(name) : cm(name);
  return size > 0 && Number.isFinite(size) ? size : 0;
}
const text = size => show(size) + ' ' + (unit() === 'cm' ? tr('سم', 'cm') : tr('م', 'm'));
function draw() {
  const rows = [];
  const add = (name, value) => value && rows.push([name, value]);
  if (box) {
    add(tr('المخطط', 'Layout'), pick(SHAPE_NAMES[chosen('shape')] || ['', '']));
    for (const name of ['length', 'length2', 'length3']) if (visible(name) && measure(name)) add(sizeName(name), text(measure(name)));
    if (measure('height')) add(sizeName('height'), text(measure('height')));
    if (chosen('depth')) add(tr('العمق', 'Depth'), text(+chosen('depth') * 100));
    if (kitchen && chosen('island') === '1') add(tr('الجزيرة', 'Island'), measure('island_length') && measure('island_width') ? text(measure('island_length')) + ' × ' + text(measure('island_width')) : tr('مع جزيرة', 'Included'));
    if (closet) add(tr('نوع الواجهة', 'Front type'), chosen('door') === 'glass' ? tr('زجاجية', 'Glass') + (measure('doors') ? ' · ' + measure('doors') : '') : tr('عادية', 'Regular'));
  } else {
    if (measure('width')) add(sizeName('width'), text(measure('width')));
    if (measure('height')) add(sizeName('height'), text(measure('height')));
    if (interior) add(tr('آلية الفتح', 'Opening'), pick(TYPE_NAMES[chosen('type')] || ['', '']));
    if (visible('leaves')) add(tr('الضلف', 'Leaves'), chosen('leaves'));
  }
  for (const field in groups) {
    if (field === 'size' || !visible(field)) continue;
    const keys = groups[field].many ? many(field) : [chosen(field)];
    add(pick(groups[field].title), keys.map(key => itemOf(field, key)?.name).filter(Boolean).join(tr('، ', ', ')));
  }
  $('summary').replaceChildren(...rows.map(([name, value]) => {
    const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = name; dd.textContent = value; row.append(dt, dd); return row;
  }));
  const known = measure(box ? 'length' : 'width') && measure('height');
  const sizes = (!known ? [] : box ? [measure('length'), measure('height'), +chosen('depth') * 100] : [measure('width'), measure('height')]).map(size => show(size));
  const material = itemOf('material', chosen('material'))?.name;
  $('brief').textContent = [sizes.length ? sizes.join(' × ') + ' ' + (unit() === 'cm' ? tr('سم', 'cm') : tr('م', 'm')) : tr('اعرض الرسم والملخص', 'Show the sketch and summary'), material].filter(Boolean).join(' · ');
  $('sketch').innerHTML = sketch();
  $('sketch').setAttribute('aria-label', tr('رسم تقريبي: ', 'Sketch: ') + rows.slice(0, 5).map(row => row.join(' ')).join(tr('، ', ', ')));
  window.DecorCalc?.show();
}
function sketch() {
  const wood = itemOf('material', chosen('material'))?.colour || '#a88668';
  const top = itemOf('countertop', chosen('countertop'))?.colour || '#e8e1d5';
  const line = 'stroke="#3d2f25" stroke-width="1"';
  const rect = (x, y, w, h, fill, extra = line) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" fill="${fill}" ${extra}/>`;
  const path = (d, extra = '') => `<path d="${d}" fill="none" ${line} ${extra}/>`;
  const label = (x, y, value, turn) => `<text x="${x}" y="${y}"${turn ? ` transform="rotate(-90 ${x} ${y})"` : ''} direction="${english() ? 'ltr' : 'rtl'}">${value}</text>`;
  const dash = tr('؟', '?');
  const W = measure(box ? 'length' : 'width') || { kitchen: 360, closet: 240, 'interior-door': 90, 'exterior-door': 180 }[kind];
  const H = measure('height') || { kitchen: 250, closet: 240, 'interior-door': 210, 'exterior-door': 270 }[kind];
  const shape = chosen('shape'), plan = box && shape !== 'straight' || kitchen && chosen('island') === '1';
  const areaW = plan ? 235 : 330, k = Math.min(areaW / W, 215 / H);
  const w = W * k, h = H * k, x = 50 + (areaW - w) / 2, y = 42 + (215 - h);
  let s = path(`M${x} ${y - 14}H${x + w}M${x} ${y - 19}v10M${x + w} ${y - 19}v10`) + path(`M${x - 14} ${y}V${y + h}M${x - 19} ${y}h10M${x - 19} ${y + h}h10`)
    + label(x + w / 2, y - 21, measure(box ? 'length' : 'width') ? text(W) : dash) + label(x - 22, y + h / 2, measure('height') ? text(H) : dash, true);
  if (kitchen) {
    const n = Math.max(1, Math.min(24, Math.round(W / 60))), u = w / n, base = Math.min(90, H * .42) * k, slab = Math.max(3, 4 * k);
    s += rect(x, y, w, h, '#e7dfd0', '');
    const upper = H > 170 ? (H - 145) * k : 0;
    for (let i = 0; i < n; i++) {
      if (upper) s += rect(x + i * u, y, u, upper, wood) + path(`M${x + i * u + u * .3} ${y + upper - 5}h${u * .4}`, 'stroke-width="2"');
      s += rect(x + i * u, y + h - base, u, base - 8 * k, wood) + path(`M${x + i * u + u * .3} ${y + h - base + 9}h${u * .4}`, 'stroke-width="2"');
    }
    s += rect(x, y + h - 8 * k, w, 8 * k, '#2c211a', '') + rect(x - 2, y + h - base - slab, w + 4, slab, top);
  } else if (closet) {
    const n = Math.max(1, Math.min(40, Math.round(W / 50))), u = w / n, glass = chosen('door') === 'glass' ? measure('doors') || 1 : 0;
    for (let i = 0; i < n; i++) s += rect(x + i * u, y, u, h - 5, i < glass ? '#b9d2d6' : wood) + path(`M${x + i * u + (i % 2 ? 5 : u - 5)} ${y + h * .45}v${h * .12}`, 'stroke-width="2"');
    s += rect(x, y + h - 5, w, 5, '#2c211a', '');
  } else {
    const n = visible('leaves') ? +chosen('leaves') || 1 : 1, parts = n === 1.5 ? [2 / 3, 1 / 3] : Array(n).fill(1 / n);
    let at = x;
    s += rect(x - 5, y - 5, w + 10, h + 5, '#d9cdb9');
    for (const [i, part] of parts.entries()) {
      const u = w * part, pad = Math.min(8, u * .12);
      s += rect(at, y, u, h, wood) + path(`M${at + pad} ${y + pad}h${u - 2 * pad}v${h * .52}h${pad * 2 - u}zM${at + pad} ${y + h * .62}h${u - 2 * pad}v${h * .38 - pad}h${pad * 2 - u}z`, 'opacity=".55"')
        + path(`M${at + (i % 2 ? pad / 2 : u - pad / 2)} ${y + h * .5}v${Math.min(20, h * .1)}`, 'stroke-width="3"');
      if (chosen('type') === 'folding' && i % 2 === 0) s += path(`M${at} ${y + h + 10}l${u} 10`, 'stroke-width="2"');
      else if (chosen('type') === 'folding') s += path(`M${at} ${y + h + 20}l${u} -10`, 'stroke-width="2"');
      at += u;
    }
    if (chosen('type') === 'sliding') s += rect(x - 14, y - 9, w + 28, 5, '#2c211a', '') + path(`M${x + w * .3} ${y + h + 14}h${w * .4}m-6 -5l6 5l-6 5`, 'stroke-width="2"');
  }
  if (plan) {
    // Top view of the runs and the island.
    const a = W, b = (visible('length2') && measure('length2')) || 160, c = (visible('length3') && measure('length3')) || 160, d = +chosen('depth') * 100 || 60;
    const il = measure('island_length') || 160, iw = measure('island_width') || 85, island = kitchen && chosen('island') === '1';
    const deep = Math.max(shape === 'straight' ? d : b, shape === 'U' ? c : 0, island ? d + 100 + iw : 0), q = Math.min(96 / a, 150 / deep), px = 308, py = 74;
    const fill = kitchen ? top : wood;
    s += label(px + 48, py - 12, tr('المسقط', 'Plan')) + rect(px, py, a * q, d * q, fill);
    if (shape !== 'straight') s += rect(shape === 'U' ? px : px + (a - d) * q, py, d * q, b * q, fill);
    if (shape === 'U') s += rect(px + (a - d) * q, py, d * q, c * q, fill);
    if (island) s += rect(px + (a - il) / 2 * q, py + (d + 100) * q, il * q, iw * q, fill);
  }
  return s;
}

/* ---- Moving to the studio and back ---- */

const mapped = (field, i) => studio.map[field][i] ?? studio.map.custom;
/** The wardrobe saves the position in its own list; the others save the finish number. */
const woodAt = tone => studio.order ? studio.order[tone] ?? 99 : tone;
const toneOf = wood => studio.order ? studio.order.indexOf(wood) : wood;

/** The studio's values for the current choices, and what it cannot show. */
/** The most doors the studio can hang on these sizes, after the corner takes its part of an L shape. Mirrors leaves18.js. */
function glassRoom(state, values) {
  let sides = [values.length, values.length2, values.length3].slice(0, SHAPES.indexOf(values.shape) + 1);
  if (values.shape === 'L') {
    const gap = [5, 8, 10].includes(state.gap) ? state.gap : 5, reserve = span => (values.depth || state.depth || 60) + span + gap;
    const span = [0, 32, 45, 40][state.corner] ?? 32, used = reserve(Math.min(...sides) >= reserve(span) + 40 ? span : 0);
    sides = sides.map(side => side - used);
  }
  return sides.reduce((sum, side) => sum + (side > 0 ? Math.max(Math.ceil(side / 60), Math.floor(side / 30)) : 0), 0) || Infinity;
}
function toStudio() {
  const state = store.get(STATE_KEY) || {}, values = {}, notes = [];
  const fit = (field, name) => {
    const size = ['width', 'height'].includes(field) && !box ? doorSize(field) : cm(field);
    if (!Number.isFinite(size)) return;
    const [min, max] = studio.limits[field], near = Math.min(max, Math.max(min, Math.round(size)));
    if (size < min || size > max) notes.push(tr(`${name || sizeName(field)}: الاستوديو يرسم من ${min} إلى ${max} سم، وسيعرض ${near} سم.`, `${name || sizeName(field)}: the studio draws ${min} to ${max} cm and will show ${near} cm.`));
    values[field] = near;
  };
  const finish = (field, option, key) => {
    const now = Number.isInteger(state[key]) ? state[key] : 0, index = field === 'tone' ? woodAt(now) : now;
    const hidden = studio.hidden[field] || [];
    let use = index;
    if (option && (mapped(field, index) !== option || hidden.includes(index))) {
      const found = studio.map[field].findIndex((value, i) => value === option && !hidden.includes(i));
      if (found >= 0) use = found;
      else notes.push(tr(`«${itemOf(field === 'tone' ? 'material' : 'countertop', option)?.name}» بلا لون في الاستوديو. سيعرض لوناً آخر، ويبقى اختيارك هنا.`, `The studio has no finish for "${itemOf(field === 'tone' ? 'material' : 'countertop', option)?.name}". It will show another; your choice stays here.`));
    }
    values[key] = field === 'tone' && use !== index ? toneOf(use) : now;
  };
  if (box) {
    values.shape = chosen('shape');
    for (const name of ['length', 'length2', 'length3']) if (visible(name)) fit(name);
    fit('height');
    if (chosen('depth')) values.depth = Math.round(+chosen('depth') * 100);
  } else { fit('width'); fit('height'); }
  finish('tone', chosen('material'), 'tone');
  if (kitchen) {
    finish('stone', chosen('countertop'), 'stone');
    values.island = +chosen('island');
    if (values.island) { fit('island_length'); fit('island_width'); }
  }
  if (closet) {
    values.door = chosen('door');
    if (values.door === 'glass') {
      fit('doors');
      const room = glassRoom(state, values);
      if (values.doors > room) {
        notes.push(tr(`${sizeName('doors')}: مقاسات الخزانة تتسع لعدد ${room} في الاستوديو، وسيعرض ${room}.`, `${sizeName('doors')}: this wardrobe has room for ${room} in the studio, which will show ${room}.`));
        values.doors = room;
      }
      const now = state.custom16?.tint ?? 0, tint = studio.map.tint[now] === chosen('glass') ? now : studio.map.tint.indexOf(chosen('glass'));
      values.tint = tint < 0 ? now : tint;
    }
  }
  if (!box) {
    const now = Number.isInteger(state.look) ? state.look : exterior ? 4 : 6, wanted = exterior ? chosen('design') : many('features');
    const fits = key => exterior ? key === wanted : key ? wanted.includes(key) : !studio.map.look.some(other => other && wanted.includes(other));
    const found = fits(studio.map.look[now]) ? now : studio.map.look.findIndex(fits);
    values.look = exterior && !wanted || found < 0 ? now : found;
    if (exterior) {
      const thick = state.custom16?.thick === 1 ? 1 : 0, wantedThick = [studio.map.thickness, studio.map.thick3].indexOf(chosen('thickness'));
      values.thick = wantedThick < 0 || studio.map.thickness === studio.map.thick3 ? thick : wantedThick;
    }
    if (interior) {
      values.type = chosen('type') === 'sliding' ? 'sliding' : 'normal';
      if (chosen('type') === 'folding') notes.push(tr('الاستوديو لا يرسم الباب القابل للطي. سيعرضه مفصلياً.', 'The studio does not draw folding doors. It will show a hinged door.'));
    }
    const w = values.width;
    if (w) values.leaves = exterior ? (w >= 180 ? 2 : w >= 160 ? 1.5 : 1) : w > 120 ? 2 : 1;
  }
  return { state, values, notes };
}
function openStudio({ state, values }) {
  const put = (key, value) => { if (value !== undefined) state[key] = value; };
  const sizes = () => JSON.stringify([state.shape, state.w, state.w2, state.w3]), before = sizes();
  const tone = state.tone;
  if (box) put('shape', kitchen ? SHAPES.indexOf(values.shape) : values.shape);
  put('w', box ? values.length : values.width);
  put('h', values.height); put('depth', values.depth); put('tone', values.tone);
  if (kitchen) { put('b', values.length2); put('c', values.length3); put('stone', values.stone); put('island', values.island); put('il', values.island_length); put('iw', values.island_width); }
  if (closet) {
    put('w2', values.length2); put('w3', values.length3);
    if (!Array.isArray(state.runs)) state.fit18 = 1;
    // A design whose doors match its units counts its glass doors in pane18.
    const matched = state.fit18 === 1 && Number.isInteger(state.pane18), panes = matched ? state.pane18 : state.glass;
    const same = sizes() === before && values.door === (matched ? panes ? 'glass' : 'regular' : state.door) && (values.door !== 'glass' || values.doors === panes);
    // Fronts chosen one by one no longer fit other sizes or another front type.
    if (!same) { put('door', values.door); put('glass', values.doors); delete state.front18; delete state.custom16?.mirror; }
    if (values.door === 'glass' && values.doors && (!same || !matched && !state.front18)) state.take18 = values.doors;
    state.runs = Array.isArray(state.runs) && state.runs.length === 3 ? state.runs : [[], [], []];
    state.custom16 = { ...state.custom16, ...(values.tint === undefined ? {} : { tint: values.tint }) };
  }
  if (values.thick !== undefined) state.custom16 = { ...state.custom16, thick: values.thick };
  if (!box) { put('look', values.look); if (interior) state.type = +(values.type === 'sliding'); }
  if (state.tone !== tone && state.custom16) { delete state.custom16.paint; delete state.custom16.decor; }
  if (window.DecorCalc) state.custom16 = { ...state.custom16, ...window.DecorCalc.saved() };
  sent = values;
  keep();
  if (!store.set(STATE_KEY, state)) {
    note([tr('تعذّر نقل الاختيارات. تحقق من مساحة المتصفح.', 'The choices could not be moved. Check browser storage.')]);
    return;
  }
  location.assign('../studio.php?product=' + kind);
}
function note(lines, ready) {
  const place = $('studio-note'), list = document.createElement('ul');
  list.append(...lines.map(line => { const li = document.createElement('li'); li.textContent = line; return li; }));
  place.replaceChildren(list);
  if (ready) {
    const yes = document.createElement('button'), no = document.createElement('button');
    yes.type = no.type = 'button';
    yes.textContent = tr('افتح الاستوديو', 'Open the studio'); no.textContent = tr('ابقَ هنا', 'Stay here');
    yes.onclick = () => openStudio(ready); no.onclick = () => { place.hidden = true; $('open-studio').focus(); };
    place.append(yes, no);
  }
  place.hidden = false;
  place.querySelector('button')?.focus();
}
$('open-studio').onclick = () => {
  const ready = toStudio();
  ready.notes.length ? note([...ready.notes, tr('تبقى قيمك هنا كما كتبتها ما لم تغيّرها في الاستوديو.', 'Your values here stay as you typed them unless you change them in the studio.')], ready) : openStudio(ready);
};

function fromStudio(design) {
  const values = {};
  if (box) {
    values.shape = SHAPES[design.lengths.length - 1];
    design.lengths.forEach((length, i) => { values['length' + (i ? i + 1 : '')] = length; });
    values.depth = design.depth;
  } else values.width = design.width;
  values.height = design.height;
  values.tone = design.tone;
  if (kitchen) { values.stone = design.stone; values.island = +!!design.island; if (design.island) { values.island_length = design.il; values.island_width = design.iw; } }
  if (closet) {
    values.door = design.door;
    if (design.door === 'glass') { values.doors = design.glass; values.tint = store.get(STATE_KEY)?.custom16?.tint ?? 0; }
  }
  if (!box) { values.look = design.look; values.leaves = design.leaves; }
  if (interior) values.type = design.type;
  if (exterior) values.thick = store.get(STATE_KEY)?.custom16?.thick === 1 ? 1 : 0;
  return values;
}
/** Changes only what the customer changed in the studio, so half centimetres and unmapped options stay. */
function applyStudio(design) {
  const values = fromStudio(design), fresh = name => values[name] !== undefined && (!sent || sent[name] !== values[name]);
  for (const name of ['shape', 'island', 'door', 'type']) if (fresh(name)) choose(name, values[name]);
  if (fresh('depth')) choose('depth', values.depth / 100);
  if (box) { for (const name of SIZE_FIELDS) if (fresh(name)) setSize(name, values[name]); }
  else if (fresh('width') || fresh('height')) {
    const width = fresh('width') ? values.width : doorSize('width'), height = fresh('height') ? values.height : doorSize('height');
    if (interior) choose('size', items.size?.find(item => item.key !== 'custom' && Math.abs(item.width * 100 - width) < 1e-6 && Math.abs(item.height * 100 - height) < 1e-6)?.key ?? 'custom');
    setSize('width', width); setSize('height', height);
  }
  if (fresh('tone')) choose('material', mapped('tone', woodAt(values.tone)));
  if (fresh('stone')) choose('countertop', mapped('stone', values.stone));
  if (fresh('tint')) choose('glass', studio.map.tint[values.tint]);
  if (studio.map.finish && !chosen('finish')) choose('finish', studio.map.finish);
  if (fresh('look')) {
    if (exterior) choose('design', studio.map.look[values.look]);
    else {
      const key = studio.map.look[values.look];
      for (const input of radios('features')) if (studio.map.look.includes(input.value)) input.checked = input.value === key;
    }
  }
  if (exterior && (fresh('thick') || !chosen('thickness'))) choose('thickness', values.thick ? studio.map.thick3 : studio.map.thickness);
  sync();
  if (fresh('leaves') && leafOffers().includes(values.leaves)) choose('leaves', values.leaves);
  sent = values;
}
/** True while the attached drawing has the sizes that are in the form. */
function drawingFits() {
  return !sent || SIZE_FIELDS.every(name => sent[name] === undefined || !visible(name) && box || Math.abs((box ? cm(name) : doorSize(name)) - sent[name]) < .51);
}
function renderAttached() {
  const design = attached && store.get('ks4-' + kind);
  if (attached && design?.time !== attached) attached = null;
  $('attached').hidden = !attached;
  markDrawn();
  if (!attached) return;
  $('attached-text').textContent = drawingFits()
    ? tr('أُرفق رسم الاستوديو ونُقلت المقاسات والخامات. راجعها ثم أكمل الخطوات.', 'The studio drawing is attached, with its sizes and finishes. Review them, then complete the steps.')
    : tr('تختلف المقاسات هنا عن الرسم المرفق. عدّل التصميم في الاستوديو ليطابقها، أو أزل الرسم.', 'These sizes differ from the attached drawing. Edit it in the studio to match, or remove it.');
  $('attached-summary').textContent = design.summary;
}
$('attached-edit').onclick = () => $('open-studio').click();
$('attached-remove').onclick = () => {
  if (busy) return;
  attached = null;
  renderAttached();
  // A shown result counted the drawing's fittings, so go back to the extras that replace them.
  if (step === 4) { step = reached = 3; price = saved = null; say(''); render(); }
  changed();
};

/* ---- Start ---- */

function restore() {
  const draft = store.get(DRAFT);
  if (draft && draft.uid !== data.uid) {
    // Another customer used this tab.
    store.drop(DRAFT); store.drop('ks4-' + kind);
  } else if (draft?.input) {
    const input = draft.input;
    choose('unit', input.unit);
    for (const name in draft.all || {}) if ($(name)) $(name).value = draft.all[name];
    for (const name of ['shape', 'depth', 'island', 'door', 'type', 'leaves']) if (input[name] !== undefined) choose(name, input[name]);
    for (const field in groups) {
      const keys = [].concat(input[field] ?? []);
      for (const radio of radios(field)) radio.checked = keys.includes(radio.value);
    }
    ({ handled = 0, attached = null, sent = null, saved = null } = draft);
  }
}
document.addEventListener('decor18', () => { draw(); });
let stored = 'cm';
try { stored = localStorage.getItem('woodwork_dim_unit') === 'm' ? 'm' : 'cm'; } catch {}
choose('unit', stored);
if (box) { choose('shape', data.defaults.shape); choose('depth', data.defaults.depth / 100); }
if (kitchen) choose('island', '0');
if (closet) choose('door', 'regular');
if (interior) choose('type', 'normal');
for (const field in groups) if (!groups[field].many && items[field]?.length === 1 && field !== 'size') choose(field, items[field][0].key);
restore();
let lastUnit = unit();
sync();
const design = store.get('ks4-' + kind);
if (new URLSearchParams(location.search).get('studio') === '1' && design?.kind === kind && design.time !== handled && Math.abs(Date.now() - design.time) < 7200000 && design.views?.length) {
  try { applyStudio(design); handled = attached = design.time; saved = null; } catch { attached = null; }
}
renderAttached();
sync();
render();
keep();
if (innerWidth <= 900) $('live').open = false;

form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', event => {
  const name = event.target.name;
  if (event.target.id === 'message') return;
  if (name === 'unit') {
    const now = unit();
    for (const field of SIZE_FIELDS) {
      const value = field === 'doors' ? NaN : +clean($(field).value);
      if ($(field).value !== '' && Number.isFinite(value) && now !== lastUnit) $(field).value = String(Math.round((now === 'm' ? value / 100 : value * 100) * 1e5) / 1e5);
      if (form.querySelector('[data-field="' + field + '"]').classList.contains('bad')) mark(field, ...(sizeProblem(field) || []));
    }
    lastUnit = now;
    try { localStorage.setItem('woodwork_dim_unit', now); } catch {}
  } else if (limits[name]) {
    if (!sizeProblem(name)) mark(name);
  } else if (name) {
    mark(name);
    if (name === 'shape' || name === 'island' || name === 'door' || name === 'size') for (const field of SIZE_FIELDS) mark(field);
  } else { saved = null; render(); return; }
  changed();
});
form.addEventListener('focusout', event => {
  const name = event.target.name;
  if (limits[name] && event.target.value !== '') mark(name, ...(sizeProblem(name) || []));
});
form.addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.matches('input:not([type=checkbox])')) { event.preventDefault(); $('next').click(); }
});
$('next').onclick = () => step === 4 ? save() : go(step + 1);
$('back').onclick = () => go(step - 1);
for (const button of document.querySelectorAll('[data-go]')) button.onclick = () => +button.dataset.go !== step && go(+button.dataset.go);
for (const image of document.querySelectorAll('.card img')) {
  image.addEventListener('error', () => {
    if (/\.jpg$/.test(image.src)) image.src = image.src.replace(/\.jpg$/, '.png');
    else { image.closest('.card').classList.remove('pictured'); image.remove(); }
  });
}
const language = $('language');
language.textContent = tr('EN', 'عربي');
language.onclick = () => {
  const root = document.documentElement;
  root.lang = english() ? 'ar' : 'en';
  root.dir = english() ? 'ltr' : 'rtl';
  language.textContent = tr('EN', 'عربي');
  try { localStorage.lang = root.lang; } catch {}
  for (const field of document.querySelectorAll('.bad')) { const name = field.dataset.field; mark(name, ...(limits[name] ? sizeProblem(name) || [] : [])); }
  sync(); render(); renderAttached();
  $('studio-note').hidden = true;
  if (price) { showPrice(); if (saved) showSaved(); }
};
// The browser's back button can bring back an old copy of the page.
addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
})();
