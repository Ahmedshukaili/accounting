// Runs against a local copy of the site and fake_twilio.php; never a real host.
// SITE, FAKE_TWILIO_DIR and SQL (a mysql command) come from the environment.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execSync } from 'node:child_process';

const { SITE, FAKE_TWILIO_DIR: DIR, SQL, ADMIN_COOKIE } = process.env;
assert.match(SITE, /^http:\/\/127\.0\.0\.1:/);
const sql = query => execSync(SQL, { input: query }).toString().trim();
const mode = value => fs.writeFileSync(`${DIR}/mode.txt`, value);
const read = name => JSON.parse(fs.readFileSync(`${DIR}/${name}.json`, 'utf8'));
const write = (name, data) => fs.writeFileSync(`${DIR}/${name}.json`, JSON.stringify(data));
const sent = () => read('sent');
const count = () => Number(fs.existsSync(`${DIR}/count.txt`) ? fs.readFileSync(`${DIR}/count.txt`, 'utf8') : 0);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const ACCOUNT = 'AC' + 'a1'.repeat(16), TOKEN = 'b2'.repeat(16), SERVICE = 'VA' + 'c3'.repeat(16), MESSAGING = 'MG' + 'd4'.repeat(16);
let phoneNumber = 91000000 + (Date.now() % 900000);

function client() {
  const jar = {};
  return {
    phone: String(phoneNumber++),
    async post(path, fields, headers = {}) {
      const response = await fetch(`${SITE}${path}`, {
        method: 'POST', redirect: 'manual', body: new URLSearchParams(fields),
        headers: { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...headers },
      });
      for (const line of response.headers.getSetCookie()) { const [k, v] = line.split(';')[0].split('='); jar[k] = v; }
      const text = await response.text();
      return { status: response.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
    },
    async send(purpose = 'customer_auth') {
      return (await this.post('/woodwork/handlers/send_otp.php', { name: 'Test User', phone: this.phone, lang: 'en', purpose })).json;
    },
    async state(delivery) { return (await this.post('/woodwork/handlers/otp_status.php', { delivery, lang: 'en' })).json; },
    async verify(otp) { return (await this.post('/woodwork/handlers/auth_otp_login.php', { name: 'Test User', phone: this.phone, otp, lang: 'en' })).json; },
  };
}
const code = () => read('verification').code;
const wrong = () => code() === '000000' ? '111111' : '000000';
const KEY = 'SK' + 'e5'.repeat(16), SECRET = 'f6'.repeat(16), SENDER = i => 'XE' + String(i).repeat(32);
const twilio = (linked = true, senders = ['whatsapp:+96890000001'], length = 6, status = 'ONLINE') => {
  write('login', { [KEY]: SECRET });
  write('service', { sid: SERVICE, account_sid: ACCOUNT, code_length: length, whatsapp: { msg_service_sid: linked ? MESSAGING : null } });
  const entries = senders.map((sender, i) => [SENDER(i + 1), sender]);
  write('senders', {
    sid: MESSAGING, list: Object.fromEntries(entries),
    details: Object.fromEntries([...entries, [SENDER(9), 'whatsapp:+15550000001']].map(([sid, sender]) => [sid, { sender_id: sender, status, profile: { name: 'Test Wood' }, properties: { messaging_limit: 'Unavailable' } }])),
  });
};
const user = () => fs.readFileSync(`${DIR}/user.txt`, 'utf8');
const row = handle => sql(`SELECT status, IFNULL(error_code,'-') FROM woodwork_otp_deliveries WHERE handle='${handle}'`).replace('\t', ' ');
const seed = (n, channel, phone, address, age) => sql('INSERT INTO woodwork_otp_requests (channel, phone, address, created_at) VALUES ' + Array(n).fill(`('${channel}', '${phone}', '${address}', UNIX_TIMESTAMP() - ${age})`));
const requests = where => Number(sql(`SELECT COUNT(*) FROM woodwork_otp_requests WHERE ${where}`));
const HERE = '7f000001'; // 127.0.0.1
const saved = (sid = ACCOUNT, token = TOKEN) => sql(`REPLACE INTO woodwork_settings (setting_key, setting_value) VALUES ('calculator_otp_twilio_sid', '${sid}'), ('calculator_otp_twilio_token', '${token}')`);
const enable = (on = 1, key = true) => { twilio(); saved(); sql(`REPLACE INTO woodwork_whatsapp_verify (id, enabled, service_sid, messaging_sid, account_sid, api_key, api_secret) VALUES (1, ${on}, '${SERVICE}', '${MESSAGING}', ${key ? `'${ACCOUNT}', '${KEY}', '${SECRET}'` : "'', '', ''"})`); };
const email = (user, lang = 'en') => user.post('/woodwork/handlers/send_email_otp.php', { name: 'Test User', phone: user.phone, email: 'a@example.com', lang });

const tests = {
  async 'stays off, and keeps the old path, until it is configured'() {
    sql("DROP TABLE IF EXISTS woodwork_whatsapp_verify, woodwork_otp_deliveries; DELETE FROM woodwork_settings WHERE setting_key LIKE 'calculator_otp_twilio%'");
    const before = count(), user = client(), reply = await user.send();
    assert.equal(reply.success, false);
    assert.ok(!('delivery' in reply));
    assert.equal(count(), before);
    assert.equal((await user.send()).offer_email, true);
  },
  async 'admin page: needs an admin, and turns on only after Twilio confirms the setup'() {
    const page = '/acounting/woodwork/whatsapp_otp.php';
    mode('delivered'); twilio(false, []);
    assert.equal((await fetch(SITE + page, { redirect: 'manual' })).status, 302);
    const get = async (query = '') => (await fetch(SITE + page + query, { headers: { cookie: ADMIN_COOKIE } })).text();
    const csrf = (await get()).match(/name="token" value="([0-9a-f]+)"/)[1];
    const act = (fields, token = csrf) => client().post(page, { token, action: 'save', service_sid: SERVICE, messaging_sid: MESSAGING, ...fields }, { cookie: ADMIN_COOKIE });
    const state = () => sql('SELECT enabled FROM woodwork_whatsapp_verify');
    assert.equal((await act({}, 'x')).status, 403);
    assert.equal((await act({ service_sid: 'VA123' })).status, 200);
    assert.equal(state(), '');
    await act({ enabled: 1 });
    assert.equal(state(), '0', 'no Twilio account saved');
    assert.match(await get(), /لم يُحفظ مفتاح Twilio بعد/);
    saved();
    await act({ enabled: 1 });
    assert.equal(state(), '0', 'no sender');
    const text = await get('?check=1');
    assert.match(text, /لا يوجد رقم مرسل واتساب/);
    assert.ok(!text.includes('value="link"'), 'nothing to link without a sender');
    assert.ok(!text.includes(TOKEN));
    twilio(false, ['whatsapp:+14155238886']); await act({ enabled: 1 });
    assert.equal(state(), '0', 'sandbox sender');
    twilio(true, ['whatsapp:+96890000001', 'whatsapp:+15550000001']); await act({ enabled: 1 });
    assert.equal(state(), '0', 'WhatsApp-provided 555 number');
    assert.match(await get('?check=1'), /أرقام واتساب الافتراضية/);
    twilio(false, undefined, 4); await act({ enabled: 1 });
    assert.equal(state(), '0', 'not linked');
    assert.match(await get('?check=1'), /value="link"/);
    await act({ action: 'link' });
    assert.deepEqual([read('service').whatsapp.msg_service_sid, read('service').code_length], [MESSAGING, 6]);
    assert.match(await get('?check=1'), /الفحص سليم/);
    mode('badauth'); await act({ enabled: 1 });
    assert.equal(state(), '0', 'wrong account details');
    assert.match(await get('?check=1'), /Twilio رفض الدخول/);
    mode('delivered');
    const before = count();
    assert.equal((await act({ action: 'test', phone: '123' })).status, 200);
    assert.equal(count(), before);
    await act({ action: 'test', phone: client().phone });
    assert.equal(count(), before + 1, 'a test works while the service is off');
    assert.equal(state(), '0');
    await act({ enabled: 1 });
    assert.equal(state(), '1');
    await act({});
    assert.equal(state(), '0');
  },
  async 'delivered: right request, honest wording, sign-in works once'() {
    enable(); mode('sent');
    const user = client(), reply = await user.send();
    assert.deepEqual(sent(), { To: `+968${user.phone}`, Channel: 'whatsapp', Locale: 'en' });
    assert.match(reply.message, /Waiting for delivery/);
    assert.equal(reply.offer_email, false);
    assert.equal((await user.state(reply.delivery)).state, 'pending', 'sent is not delivered');
    mode('delivered'); await wait(4200);
    assert.equal((await user.state(reply.delivery)).state, 'delivered');
    assert.equal((await client().state(reply.delivery)).success, false, 'only the browser that asked can read it');
    assert.match((await user.verify(wrong())).message, /Incorrect/);
    const good = code();
    assert.equal((await user.verify(good)).success, true);
    assert.equal(row(reply.delivery), 'approved -');
    assert.equal((await user.verify(good)).success, false, 'a code works once');
  },
  async 'the stored handle is never accepted as a code'() {
    enable(); mode('delivered');
    const user = client(), reply = await user.send();
    assert.equal((await user.verify(reply.delivery)).success, false);
    assert.equal((await user.verify(reply.delivery.replace(/\D/g, '').slice(0, 6).padEnd(6, '1'))).success, false);
  },
  async 'another browser can finish, and another phone cannot use the code'() {
    enable(); mode('delivered');
    const user = client(); await user.send();
    const thief = client();
    assert.equal((await thief.verify(code())).success, false);
    const other = client(); other.phone = user.phone;
    assert.equal((await other.verify(code())).success, true);
    assert.equal((await user.verify(code())).success, false);
  },
  async 'undelivered: says so, and email appears after the second try as before'() {
    enable(); mode('undelivered');
    const user = client(), first = await user.send(), state = await user.state(first.delivery);
    assert.equal(state.state, 'failed');
    assert.match(state.message, /not delivered/);
    assert.ok(!/email/.test(state.message));
    assert.equal(row(first.delivery), 'undelivered 63024');
    assert.equal((await email(user)).json.success, false, 'email still needs two tries');
    const second = await user.send();
    assert.equal(second.offer_email, true);
    assert.match((await user.state(second.delivery)).message, /email/);
    const whatsapp = code();
    assert.equal((await email(user)).json.success, true);
    assert.equal((await user.verify(whatsapp)).success, false, 'the email code replaced it');
  },
  async 'a second message is not reported with the first one\'s result'() {
    enable(); mode('delivered');
    const user = client(), first = await user.send();
    assert.equal((await user.state(first.delivery)).state, 'delivered');
    mode('queued');
    const second = await user.send();
    assert.equal((await user.state(second.delivery)).state, 'pending');
  },
  async 'Twilio\'s own text message after WhatsApp fails is named as a text'() {
    enable(); mode('smsfallback');
    const user = client(), reply = await user.send(), state = await user.state(reply.delivery);
    assert.equal(state.state, 'delivered');
    assert.match(state.message, /text message/);
    assert.equal((await user.verify(code())).success, true);
  },
  async 'Twilio refuses: no success, no fallback to the old path'() {
    enable();
    for (const [name, error] of [['badauth', 20003], ['notlinked', 68008], ['toomany', 60203]]) {
      mode(name);
      const user = client(), reply = await user.send();
      assert.equal(reply.success, false);
      assert.equal(reply.delivery, null);
      if (name === 'toomany') assert.match(reply.message, /10 minutes/);
      assert.equal(sql(`SELECT status, error_code FROM woodwork_otp_deliveries ORDER BY id DESC LIMIT 1`), `failed\t${error}`);
      assert.equal(sql(`SELECT COUNT(*) FROM woodwork_otp_codes WHERE phone='${user.phone}'`), '0');
    }
  },
  async 'lost reply: unconfirmed, and the code still works'() {
    enable(); mode('timeout');
    const user = client(), reply = await user.send();
    assert.equal(reply.success, true);
    assert.equal(row(reply.delivery), 'unknown -');
    mode('delivered');
    assert.equal((await user.state(reply.delivery)).state, 'pending');
    assert.equal((await user.verify(code())).success, true);
  },
  async 'expired, unreachable and too many wrong codes'() {
    enable(); mode('delivered');
    let user = client(); await user.send(); mode('down');
    assert.match((await user.verify(code())).message, /Try again shortly/);
    mode('delivered');
    assert.equal((await user.verify(code())).success, true, 'an outage does not lose the code');
    user = client(); await user.send(); write('verification', { ...read('verification'), until: 1 });
    assert.match((await user.verify(code())).message, /expired/i);
    user = client(); await user.send();
    for (let i = 0; i < 5; i++) await user.verify(wrong());
    assert.equal((await user.verify(code())).success, false);
  },
  async 'admin page: an API key is saved, used, and its secret never shown'() {
    sql("DROP TABLE woodwork_whatsapp_verify; DELETE FROM woodwork_settings WHERE setting_key LIKE 'calculator_otp_twilio%'");
    const page = '/acounting/woodwork/whatsapp_otp.php', cookie = { cookie: ADMIN_COOKIE };
    const get = async (query = '') => (await fetch(SITE + page + query, { headers: cookie })).text();
    mode('delivered'); twilio();
    const token = (await get()).match(/name="token" value="([0-9a-f]+)"/)[1];
    const save = async fields => (await client().post(page, { token, action: 'save', service_sid: SERVICE, messaging_sid: MESSAGING, account_sid: ACCOUNT, api_key: KEY, api_secret: '', ...fields }, cookie)).status;
    const row = () => sql('SELECT enabled, account_sid, api_key, api_secret FROM woodwork_whatsapp_verify').split('\t');
    assert.equal(await save({}), 200, 'a key without its secret is not saved');
    assert.equal(await save({ api_secret: SECRET, account_sid: '' }), 200);
    assert.equal(await save({ api_secret: SECRET, api_key: ACCOUNT }), 200);
    assert.equal(sql('SELECT COUNT(*) FROM woodwork_whatsapp_verify'), '0');
    assert.equal(await save({ api_secret: SECRET, enabled: 1 }), 302);
    assert.deepEqual(row(), ['1', ACCOUNT, KEY, SECRET]);
    let text = await get('?check=1');
    assert.match(text, /الفحص سليم/);
    assert.match(text, /\+96890000001/); assert.match(text, /الحالة: <strong>متصل</); assert.match(text, /Test Wood/);
    assert.ok(!text.includes(SECRET)); assert.ok(!text.includes('Unavailable'));
    assert.equal(user(), KEY);
    assert.equal(await save({ enabled: 1 }), 302);
    assert.equal(row()[3], SECRET, 'blank keeps the secret');
    assert.equal(await save({ api_key: 'SK' + '0'.repeat(32) }), 200, 'another key needs its own secret');
    assert.equal(row()[3], SECRET);
    const wrong = await client().post(page, { token, action: 'save', service_sid: 'x', messaging_sid: MESSAGING, account_sid: ACCOUNT, api_key: KEY, api_secret: 'typed-secret-value-1234567' }, cookie);
    assert.ok(!wrong.text.includes('typed-secret-value'), 'not echoed after an error');
    const refused = async (match, fields = {}) => { await save({ enabled: 1, ...fields }); assert.equal(row()[0], '0'); assert.match(await get('?check=1&refused=1'), match); };
    await refused(/ليس حساب هذا المفتاح/, { account_sid: 'AC' + '0'.repeat(32) });
    mode('limited'); await refused(/نوع Standard/); mode('delivered');
    twilio(true, undefined, 6, 'OFFLINE'); await refused(/غير متصل/);
    twilio(); await refused(/لم يجد Twilio رقم المرسل/, { sender_sid: SENDER(8) });
    await refused(/ليس في خدمة Messaging/, { sender_sid: SENDER(9) });
    text = await get('?check=1');
    assert.match(text, /\+15550000001/); assert.match(text, /أرقام واتساب الافتراضية/);
    twilio(true, ['whatsapp:+15550000001']); await refused(/وافق على التنبيه أدناه/);
    text = await get('?check=1');
    assert.match(text, /أرقام واتساب الافتراضية/); assert.match(text, /name="accept_virtual" value="1">/);
    await save({ enabled: 1, accept_virtual: 1 }); assert.equal(row()[0], '1', 'on once the admin accepts');
    text = await get('?check=1');
    assert.match(text, /الخدمة تعمل الآن/); assert.match(text, /name="accept_virtual" value="1" checked/);
    await save({ enabled: 1 }); assert.equal(row()[0], '1', 'saving again does not switch it off');
    await save({}); assert.equal(row()[0], '0', 'the off switch works');
    await refused(/وافق على التنبيه أدناه/);
    twilio(true, ['whatsapp:+15550000001'], 6, 'OFFLINE'); await refused(/غير متصل/, { accept_virtual: 1 });
    twilio(false, ['whatsapp:+15550000001']); await refused(/اربط الخدمتين الآن/, { accept_virtual: 1 });
    mode('limited'); await refused(/نوع Standard/, { accept_virtual: 1 }); mode('delivered');
    write('login', {}); await refused(/Twilio رفض الدخول/);
    twilio(); assert.equal(await save({ account_sid: '', api_key: '' }), 302);
    assert.deepEqual(row(), ['0'], 'clearing the key also clears its secret');
  },
  async 'sends and checks with the key, or with the saved token when there is no key'() {
    mode('delivered');
    for (const key of [true, false]) {
      enable(1, key);
      const customer = client(); await customer.send();
      assert.equal(user(), key ? KEY : ACCOUNT);
      assert.equal((await customer.verify(code())).success, true);
      assert.equal(user(), key ? KEY : ACCOUNT);
    }
  },
  async 'calculator codes go by WhatsApp too, with sign-in by email as the way out'() {
    enable(); mode('undelivered'); sql("REPLACE INTO woodwork_settings (setting_key, setting_value) VALUES ('calculator_require_otp_verification', '1')");
    const visitor = client(), check = otp => visitor.post('/woodwork/handlers/verify_otp.php', { phone: visitor.phone, otp, lang: 'en' });
    const first = await visitor.send('');
    assert.equal(sent().Channel, 'whatsapp');
    assert.ok(!/email/.test((await visitor.state(first.delivery)).message));
    const second = await visitor.send('');
    assert.match((await visitor.state(second.delivery)).message, /sign-in page.*email/);
    assert.deepEqual([(await check(wrong())).json.success, (await check(wrong())).json.verified], [false, false]);
    const good = code();
    assert.equal((await check(good)).json.verified, true);
    assert.equal((await check(good)).json.success, false, 'works once');
    assert.equal((await visitor.send()).offer_email, true);
    assert.equal((await email(visitor)).json.success, true);
    const page = async (name, dir = 'calculators') => (await fetch(`${SITE}/woodwork/${dir}/${name}.php`)).text();
    for (const name of ['closet', 'kitchen', 'interior-door', 'exterior-door']) {
      const on = await page(name);
      assert.ok(!/رسالة نصية|via SMS/.test(on), name);
      assert.match(on, /يصلك الرمز على واتساب/);
      enable(0);
      assert.equal(await page(name), await page(name, 'calculators0'), `${name} is unchanged while off`);
      enable();
    }
    sql("DELETE FROM woodwork_settings WHERE setting_key = 'calculator_require_otp_verification'");
  },
  async 'the sign-in page names WhatsApp only while it is on'() {
    const page = async file => (await fetch(`${SITE}/woodwork/${file}.php`)).text();
    enable(); let text = await page('login');
    assert.match(text, /إرسال الرمز إلى واتساب/); assert.match(text, /بالرمز الذي يصلك على واتساب/);
    enable(0); text = await page('login');
    assert.ok(!/fa-whatsapp|إرسال الرمز إلى واتساب|يصلك على واتساب/.test(text));
    const start = html => html.slice(0, html.indexOf('let phoneOtpTrials'));
    assert.equal(start(text), start(await page('login0')), 'the page itself is unchanged while off');
  },
  async 'switched off: the same requests and replies as the original files, and no limit'() {
    enable(0); mode('queued');
    sql(`REPLACE INTO woodwork_settings (setting_key, setting_value) VALUES ('calculator_otp_twilio_from', '+15550000000'), ('calculator_require_otp_verification', '1')`);
    const strip = value => JSON.stringify(value).replace(/\d{6,}/g, '#');
    const run = async dir => {
      const c = client(), log = [], post = async (file, fields) => { const r = await c.post(`/woodwork/${dir}/${file}.php`, { name: 'Test User', phone: c.phone, lang: 'en', ...fields }); log.push([file, r.status, r.json]); };
      const text = () => sent().Body.match(/\d{6}/)[0], request = () => { const { sid, ...rest } = sent(); log.push(rest); };
      for (let i = 0; i < 8; i++) { await post('send_otp', { purpose: 'customer_auth' }); request(); }
      await post('auth_otp_login', { otp: '000000' }); await post('auth_otp_login', { otp: text() });
      await post('send_email_otp', { email: 'a@example.com' });
      await post('send_otp', {}); request(); await post('verify_otp', { otp: '000000' }); await post('verify_otp', { otp: text() }); await post('verify_otp', { otp: text() });
      mode('badauth'); await post('send_otp', {}); await post('send_otp', { purpose: 'login', lang: 'ar' }); mode('queued');
      return strip(log.map(entry => entry?.[2]?.customer ? { ...entry[2], customer: 0 } : entry));
    };
    const now = await run('handlers'), before = await run('handlers0');
    assert.equal(now, before);
    assert.ok(before.split('"success":true').length > 9);
    assert.equal(user(), ACCOUNT);
    sql("DELETE FROM woodwork_settings WHERE setting_key IN ('calculator_otp_twilio_from', 'calculator_require_otp_verification')");
  },
  async 'switching either way does not lose a code already sent'() {
    enable(); mode('delivered');
    const first = client(); await first.send(); const whatsapp = code(); enable(0);
    assert.equal((await first.verify(whatsapp)).success, true);
    sql("REPLACE INTO woodwork_settings (setting_key, setting_value) VALUES ('calculator_otp_twilio_from', '+15550000000')");
    const second = client(); await second.send(); const text = sent().Body.match(/\d{6}/)[0]; enable();
    assert.equal((await second.verify(text)).success, true);
    sql("DELETE FROM woodwork_settings WHERE setting_key = 'calculator_otp_twilio_from'");
  },
  async 'limit, one phone: six quick tries pass, the seventh waits, email stays open'() {
    enable(); mode('delivered');
    const user = client();
    for (let i = 0; i < 6; i++) assert.equal((await user.send()).success, true);
    const before = count(), reply = await user.send();
    assert.equal(reply.success, false);
    assert.equal(count(), before, 'nothing sent');
    assert.ok(reply.retry_after > 1700 && reply.retry_after <= 1800);
    assert.match(reply.message, /30 minutes.*email/);
    const arabic = (await user.post('/woodwork/handlers/send_otp.php', { name: 'أحمد', phone: user.phone, lang: 'ar', purpose: 'customer_auth' })).json;
    assert.equal(arabic.message, 'طلبت رمز التحقق عدة مرات. حاول مرة أخرى بعد 30 دقيقة. ويمكنك الآن استلام الرمز على بريدك الإلكتروني.');
    assert.equal((await user.verify(code())).success, true, 'the last code still works');
    assert.equal((await client().send()).success, true, 'other customers are unaffected');
    const fresh = client(); fresh.phone = user.phone;
    assert.equal((await fresh.send()).offer_email, false);
    assert.equal((await fresh.send()).offer_email, true);
    assert.equal((await fresh.post('/woodwork/handlers/send_email_otp.php', { name: 'Test User', phone: user.phone, email: 'a@example.com', lang: 'en' })).json.success, true);
    sql('UPDATE woodwork_otp_requests SET created_at = created_at - 1800');
    assert.equal((await user.send()).success, true, 'works again after the wait');
  },
  async 'limit, one phone: ten a day'() {
    enable(); mode('delivered');
    const user = client(); await client().send();
    seed(10, 'phone', user.phone, 'other', 80000);
    const reply = await user.send();
    assert.equal(reply.success, false);
    assert.match(reply.message, /2 hours/);
  },
  async 'limit, one address: thirty an hour, whatever headers claim'() {
    enable(); mode('delivered');
    await client().send(); sql('DELETE FROM woodwork_otp_requests'); seed(30, 'phone', 'x', HERE, 90);
    const user = client();
    const reply = (await user.post('/woodwork/handlers/send_otp.php', { name: 'Test User', phone: user.phone, lang: 'ar', purpose: 'customer_auth' }, { 'X-Forwarded-For': '9.9.9.9', 'CF-Connecting-IP': '9.9.9.9' })).json;
    assert.equal(reply.success, false);
    assert.equal(reply.message, 'وصلتنا طلبات كثيرة من شبكة الإنترنت التي تستخدمها. حاول مرة أخرى بعد 59 دقيقة.');
  },
  async 'limit, whole site: 200 a day, counted apart for phone and email'() {
    enable(); mode('delivered');
    await client().send(); seed(199, 'phone', 'x', 'other', 100);
    const user = client(), before = count();
    assert.match((await user.send()).message, /daily limit.*24 hours/);
    assert.equal(count(), before);
    await user.send();
    const email = () => user.post('/woodwork/handlers/send_email_otp.php', { name: 'Test User', phone: user.phone, email: 'a@example.com', lang: 'ar' });
    assert.equal((await email()).json.success, true);
    seed(199, 'email', 'x', 'other', 100);
    const other = client(); await other.send(); await other.send();
    const refused = (await other.post('/woodwork/handlers/send_email_otp.php', { name: 'Test User', phone: other.phone, email: 'a@example.com', lang: 'ar' })).json;
    assert.equal(refused.success, false);
    assert.match(refused.message, /حدها اليومي.*24 ساعة/);
  },
  async 'limit, email: six per phone in half an hour'() {
    enable(); mode('delivered');
    const user = client(); await user.send(); await user.send();
    seed(6, 'email', user.phone, 'other', 60);
    const reply = (await user.post('/woodwork/handlers/send_email_otp.php', { name: 'Test User', phone: user.phone, email: 'a@example.com', lang: 'en' })).json;
    assert.equal(reply.success, false);
    assert.match(reply.message, /29 minutes/);
  },
  async 'limit holds when requests arrive together'() {
    enable(); mode('delivered');
    const before = count(), phone = client().phone;
    await Promise.all(Array.from({ length: 12 }, () => { const user = client(); user.phone = phone; return user.send(); }));
    assert.equal(count() - before, 6);
    assert.equal(requests(`phone='${phone}'`), 6);
  },
};
let failed = 0;
for (const [name, run] of Object.entries(tests)) {
  try { sql('DROP TABLE IF EXISTS woodwork_otp_requests'); await run(); console.log('ok  ', name); } catch (error) { failed++; console.log('FAIL', name, '\n', error.message); }
}
process.exit(failed ? 1 : 0);
