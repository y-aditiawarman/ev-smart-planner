// Durable per-user storage and signed sessions.
// With DATABASE_URL (any Postgres; this app uses Neon, pooled "-pooler" string) data survives restarts and redeploys.
// A long-running Node server, so node-postgres with a small reused Pool, as the Neon skill recommends for servers.
// Without it, data goes to ./data/store.json, which is fine locally but is wiped on Render's free tier.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const DB_URL = process.env.DATABASE_URL || '';
let pool = null, ready = null;
const FILE = path.join(__dirname, 'data', 'store.json');
let mem = null;
const fileLoad = () => { if (!mem) { try { mem = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { mem = {}; } } return mem; };
const fileSave = () => { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(mem)); fs.renameSync(FILE + '.tmp', FILE); };

function init() {
  if (ready) return ready;
  if (!DB_URL) { console.warn('WARNING: DATABASE_URL not set. Saved vehicles and trips go to ./data/store.json, which is lost on redeploy on Render free.'); return ready = Promise.resolve(); }
  const { Pool } = require('pg');
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(DB_URL) || /host=\/|sslmode=disable/.test(DB_URL);
  pool = new Pool({ connectionString: DB_URL, max: 3, idleTimeoutMillis: 30000, ssl: local ? false : true }); // Neon and other hosted Postgres: verified TLS
  pool.on('error', e => console.error('Postgres', e.message));
  return ready = pool.query('CREATE TABLE IF NOT EXISTS kv (k text PRIMARY KEY, v jsonb NOT NULL, updated timestamptz NOT NULL DEFAULT now())')
    .then(() => console.log('Storage: Postgres'))
    .catch(e => { ready = null; throw e; });
}
async function get(k) {
  await init();
  if (!pool) return fileLoad()[k];
  const r = await pool.query('SELECT v FROM kv WHERE k=$1', [k]);
  return r.rows[0] ? r.rows[0].v : undefined;
}
async function set(k, v) {
  await init();
  if (!pool) { fileLoad()[k] = v; return fileSave(); }
  await pool.query('INSERT INTO kv (k, v, updated) VALUES ($1, $2, now()) ON CONFLICT (k) DO UPDATE SET v=EXCLUDED.v, updated=now()', [k, JSON.stringify(v)]);
}
const durable = () => !!DB_URL;

// Sessions: an HMAC-signed cookie that lasts 1 day from sign-in, or until sign-out.
// The signing key is SESSION_SECRET, else one generated once and kept in storage, so no extra setup is needed.
let secret = null;
async function key() {
  if (secret) return secret;
  if (process.env.SESSION_SECRET) return secret = process.env.SESSION_SECRET;
  let s = await get('config:session_secret');
  if (!s) { s = crypto.randomBytes(32).toString('hex'); await set('config:session_secret', s); }
  return secret = s;
}
const DAY = 864e5, b64 = s => Buffer.from(s).toString('base64url');
async function sign(user) {
  const body = b64(JSON.stringify({ ...user, exp: Date.now() + DAY }));
  return body + '.' + crypto.createHmac('sha256', await key()).update(body).digest('base64url');
}
async function verify(tok) {
  if (typeof tok !== 'string' || tok.length > 4000) return null;
  const [body, mac] = tok.split('.');
  if (!body || !mac) return null;
  const want = crypto.createHmac('sha256', await key()).update(body).digest();
  const got = Buffer.from(mac, 'base64url');
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return null;
  try { const u = JSON.parse(Buffer.from(body, 'base64url').toString()); return u.exp > Date.now() ? u : null; } catch (e) { return null; }
}
module.exports = { init, get, set, durable, sign, verify, DAY };
