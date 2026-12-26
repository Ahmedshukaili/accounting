// Runs against a local copy of the site and fake_twilio.php; never a real host.
// SITE, FAKE_TWILIO_DIR and SQL (a mysql command) come from the environment.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { execFileSync, execSync } from 'node:child_process';

const { SITE, FAKE_TWILIO_DIR: DIR, SQL, ADMIN_COOKIE } = process.env;
assert.match(SITE, /^http:\/\/127\.0\.0\.1:/);
const sql = query => execSync(SQL, { input: query }).toString().trim();
const mode = value => fs.writeFileSync(`${DIR}/mode.txt`, value);
const sent = () => JSON.parse(fs.readFileSync(`${DIR}/sent.json`, 'utf8'));
const count = () => Number(fs.existsSync(`${DIR}/count.txt`) ? fs.readFileSync(`${DIR}/count.txt`, 'utf8') : 0);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const ACCOUNT = 'AC' + 'a1'.repeat(16), TOKEN = 'b2'.repeat(16), TEMPLATE = 'HX' + 'c3'.repeat(16), SENDER = '+96890000001';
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
const code = () => JSON.parse(sent().ContentVariables)['1'];
const row = handle => sql(`SELECT status, IFNULL(error_code,'-') FROM woodwork_otp_deliveries WHERE handle='${handle}'`).replace('\t', ' ');
function signed(url, params, token = TOKEN) {
  const data = url + Object.keys(params).sort().map(key => key + params[key]).join('');
  return crypto.createHmac('sha1', token).update(data).digest('base64');
}
async function callback(status, extra = {}, token = TOKEN) {
  const message = sent();
  const params = { AccountSid: ACCOUNT, MessageSid: message.sid, MessageStatus: status, From: message.From, 'Odd.Name x': 'é +&=', ...extra };
  const response = await fetch(message.StatusCallback, { method: 'POST', body: new URLSearchParams(params), headers: { 'X-Twilio-Signature': signed(message.StatusCallback, params, token) } });
  return response.status;
}
const seed = (n, channel, phone, address, age) => sql('INSERT INTO woodwork_otp_requests (channel, phone, address, created_at) VALUES ' + Array(n).fill(`('${channel}', '${phone}', '${address}', UNIX_TIMESTAMP() - ${age})`));
const requests = where => Number(sql(`SELECT COUNT(*) FROM woodwork_otp_requests WHERE ${where}`));
const HERE = '7f000001'; // 127.0.0.1
const enable = (on = 1) => sql(`REPLACE INTO woodwork_whatsapp_otp VALUES (1, ${on}, '${ACCOUNT}', '${TOKEN}', '${SENDER}', '${TEMPLATE}')`);

const tests = {
  async 'stays off, and keeps the old path, until it is configured'() {
    sql('DROP TABLE IF EXISTS woodwork_whatsapp_otp, woodwork_otp_deliveries');
    const before = count(), user = client(), reply = await user.send();
    assert.equal(reply.success, false);
    assert.ok(!('delivery' in reply));
    assert.equal(count(), before);
    assert.equal((await user.send()).offer_email, true);
  },
  async 'admin page: needs an admin, checks values, hides the token'() {
    const page = '/acounting/woodwork/whatsapp_otp.php';
    assert.equal((await fetch(SITE + page, { redirect: 'manual' })).status, 302);
    const get = async () => (await fetch(SITE + page, { headers: { cookie: ADMIN_COOKIE } })).text();
    const csrf = (await get()).match(/name="token" value="([0-9a-f]+)"/)[1];
    const save = async (fields, token = csrf) => (await client().post(page, { token, account_sid: ACCOUNT, sender: SENDER, template_sid: TEMPLATE, ...fields }, { cookie: ADMIN_COOKIE }));
    assert.equal((await save({ auth_token: TOKEN }, 'x')).status, 403);
    assert.equal((await save({ enabled: 1 })).status, 200, 'cannot turn on without a token');
    assert.equal((await save({ enabled: 1, auth_token: TOKEN, sender: '+14155238886' })).status, 200, 'sandbox sender refused');
    assert.equal(sql('SELECT COUNT(*) FROM woodwork_whatsapp_otp'), '0');
    assert.equal((await save({ auth_token: TOKEN, sender: '00968 9000 0001' })).status, 302);
    assert.equal(sql('SELECT enabled, sender FROM woodwork_whatsapp_otp'), `0\t${SENDER}`);
    assert.equal((await save({ enabled: 1, auth_token: '' })).status, 302);
    assert.equal(sql('SELECT enabled, auth_token FROM woodwork_whatsapp_otp'), `1\t${TOKEN}`, 'blank keeps the token');
    assert.ok(!(await get()).includes(TOKEN));
  },
  async 'delivered: right request, honest wording, sign-in works'() {
    enable(); mode('sent');
    const user = client(), reply = await user.send(), message = sent();
    assert.equal(message.To, `whatsapp:+968${user.phone}`);
    assert.equal(message.From, `whatsapp:${SENDER}`);
    assert.equal(message.ContentSid, TEMPLATE);
    assert.equal(message.ContentVariables, `{"1":"${code()}"}`);
    assert.match(code(), /^\d{6}$/);
    assert.ok(!('Body' in message));
    assert.match(reply.message, /Waiting for delivery/);
    assert.equal(reply.offer_email, false);
    assert.equal((await user.state(reply.delivery)).state, 'pending', 'sent is not delivered');
    mode('delivered'); await wait(2200);
    assert.equal((await user.state(reply.delivery)).state, 'delivered');
    assert.equal(row(reply.delivery), 'delivered -');
    assert.equal((await user.verify('000000')).success, false);
    assert.equal((await user.verify(code())).success, true);
    assert.equal((await user.verify(code())).success, false, 'a code works once');
  },
  async 'undelivered: says so, and email appears after the second try as before'() {
    enable(); mode('undelivered');
    const user = client(), first = await user.send(), state = await user.state(first.delivery);
    assert.equal(state.state, 'failed');
    assert.match(state.message, /not delivered/);
    assert.ok(!/email/.test(state.message));
    assert.equal(row(first.delivery), 'undelivered 63024');
    const early = await user.post('/woodwork/handlers/send_email_otp.php', { name: 'Test User', phone: user.phone, email: 'a@example.com', lang: 'en' });
    assert.equal(early.json.success, false, 'email still needs two tries');
    const second = await user.send();
    assert.equal(second.offer_email, true);
    assert.match((await user.state(second.delivery)).message, /email/);
    const email = await user.post('/woodwork/handlers/send_email_otp.php', { name: 'Test User', phone: user.phone, email: 'a@example.com', lang: 'en' });
    assert.equal(email.json.success, true);
  },
  async 'Twilio refuses: no success, no fallback to SMS'() {
    enable();
    for (const [name, error] of [['badauth', 20003], ['nosender', 63007]]) {
      mode(name);
      const user = client(), reply = await user.send();
      assert.equal(reply.success, false);
      assert.equal(reply.delivery, null);
      assert.equal(sql(`SELECT status, error_code FROM woodwork_otp_deliveries ORDER BY id DESC LIMIT 1`), `failed\t${error}`);
      assert.equal(sql(`SELECT COUNT(*) FROM woodwork_otp_codes WHERE phone='${user.phone}'`), '0');
    }
  },
  async 'signature matches the example in twilio-node'() {
    const php = `require '${new URL('whatsapp_otp.php', import.meta.url).pathname}';
      echo whatsappOtpSigned('12345', 'https://mycompany.com/myapp.php?foo=1&bar=2', ['To' => '+18005551212', 'CallSid' => 'CA1234567890ABCDE',
      'Caller' => '+14158675309', 'Digits' => '1234', 'From' => '+14158675309'], 'RSOYDt4T1cUTdK1PDd93/VVr8B8=') ? 'yes' : 'no';`;
    assert.equal(execFileSync('php', ['-r', php]).toString(), 'yes');
  },
  async 'callbacks: signed only, never move backwards'() {
    enable(); mode('queued');
    const user = client(), reply = await user.send();
    assert.equal(await callback('delivered', {}, 'wrong'), 403);
    assert.equal(await callback('delivered', { AccountSid: 'AC' + '0'.repeat(32) }), 403);
    assert.equal(row(reply.delivery), 'queued -');
    assert.equal(await callback('sent'), 204);
    assert.equal(row(reply.delivery), 'sent -');
    assert.equal(await callback('delivered'), 204);
    assert.equal(await callback('sent'), 204);
    assert.equal(await callback('nonsense'), 204);
    assert.equal(row(reply.delivery), 'delivered -');
    assert.equal(await callback('read'), 204);
    assert.equal((await user.state(reply.delivery)).state, 'delivered');
    assert.equal((await client().state(reply.delivery)).success, false, 'only the browser that asked can read it');
  },
  async 'lost reply: unconfirmed, code still works, callback settles it'() {
    enable(); mode('timeout');
    const user = client(), reply = await user.send();
    assert.equal(reply.success, true);
    assert.equal(row(reply.delivery), 'unknown -');
    assert.equal((await user.state(reply.delivery)).state, 'pending');
    assert.equal(await callback('delivered'), 204);
    assert.equal((await user.state(reply.delivery)).state, 'delivered');
    assert.equal((await user.verify(code())).success, true);
  },
  async 'expired code is refused'() {
    enable(); mode('delivered');
    const user = client(); await user.send();
    sql(`UPDATE woodwork_otp_codes SET expires_at = UNIX_TIMESTAMP() - 1 WHERE phone='${user.phone}'`);
    // A second browser reads the stored expiry; the first keeps its own copy in the session.
    const other = client(); other.phone = user.phone;
    const reply = await other.verify(code());
    assert.equal(reply.success, false);
    assert.match(reply.message, /expired/i);
  },
  async 'turning it off, and calculator codes, use the old path'() {
    enable(0); mode('delivered');
    const before = count();
    assert.ok(!('delivery' in await client().send()));
    enable();
    assert.ok(!('delivery' in await client().send('calculator')));
    assert.equal(count(), before);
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
  async 'today\'s SMS path: sign-in and calculators send, sign-in completes, both limited'() {
    enable(0); mode('queued');
    const old = { calculator_otp_twilio_sid: ACCOUNT, calculator_otp_twilio_token: TOKEN, calculator_otp_twilio_from: '+15550000000', calculator_require_otp_verification: '1' };
    for (const [key, value] of Object.entries(old)) sql(`REPLACE INTO woodwork_settings (setting_key, setting_value) VALUES ('${key}', '${value}')`);
    try {
      const user = client(), reply = await user.send();
      assert.equal(reply.success, true);
      assert.ok(!('ContentSid' in sent()));
      assert.equal((await user.verify(sent().Body.match(/\d{6}/)[0])).success, true);
      const visitor = client();
      for (let i = 0; i < 6; i++) assert.equal((await visitor.send('')).success, true);
      const before = count(), refused = await visitor.send('');
      assert.equal(refused.success, false);
      assert.match(refused.message, /30 minutes\.$/, 'calculators have no email option to offer');
      assert.equal(count(), before);
      // An old token stops this path at once; email still works.
      mode('badauth');
      const stopped = client();
      assert.equal((await stopped.send()).success, false); await stopped.send();
      assert.equal((await stopped.post('/woodwork/handlers/send_email_otp.php', { name: 'Test User', phone: stopped.phone, email: 'a@example.com', lang: 'en' })).json.success, true);
    } finally { sql(`DELETE FROM woodwork_settings WHERE setting_key IN ('${Object.keys(old).join("','")}')`); }
  },
};
let failed = 0;
for (const [name, run] of Object.entries(tests)) {
  try { sql('DROP TABLE IF EXISTS woodwork_otp_requests'); await run(); console.log('ok  ', name); } catch (error) { failed++; console.log('FAIL', name, '\n', error.message); }
}
process.exit(failed ? 1 : 0);
