// EV Smart Planner server (Node 18+, no dependencies).
// Serves ./public and proxies Google Routes, Google Places and Open Charge Map,
// so secret API keys stay in config.json on the server and never reach the browser.
const http = require('http'), fs = require('fs'), path = require('path');
// Config: config.json if present, then environment variables override it (used on Render and other hosts).
const CF = process.env.EV_CONFIG || path.join(__dirname, 'config.json');
const C = fs.existsSync(CF) ? JSON.parse(fs.readFileSync(CF, 'utf8')) : {};
try { if (fs.existsSync(CF) && process.platform !== 'win32' && (fs.statSync(CF).mode & 0o077)) console.warn('WARNING: ' + CF + ' is readable by other users. Run: chmod 600 config.json'); } catch (e) {}
const ENV = { googleServerKey: 'GOOGLE_SERVER_KEY', googleMapsBrowserKey: 'GOOGLE_MAPS_BROWSER_KEY', openChargeMapKey: 'OPEN_CHARGE_MAP_KEY', googleOAuthClientId: 'GOOGLE_OAUTH_CLIENT_ID', facebookAppId: 'FACEBOOK_APP_ID', rateLimitPerMinute: 'RATE_LIMIT_PER_MINUTE' };
for (const [k, e] of Object.entries(ENV)) if (process.env[e]) C[k] = process.env[e];
if (process.env.PORT) { C.port = Number(process.env.PORT); C.host = process.env.HOST || '0.0.0.0'; } // hosted: listen on all interfaces
const TRUST_PROXY = process.env.TRUST_PROXY === '1'; // behind Render's proxy, use the client IP it appends
const clientIp = req => { const x = TRUST_PROXY && req.headers['x-forwarded-for']; return x ? x.split(',').pop().trim() : req.socket.remoteAddress; };
if (!C.googleServerKey || !C.openChargeMapKey) console.warn('WARNING: googleServerKey / openChargeMapKey not set (config.json or GOOGLE_SERVER_KEY / OPEN_CHARGE_MAP_KEY).');
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain' };
const FM_ROUTE = 'routes.duration,routes.staticDuration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs.distanceMeters,routes.legs.steps.distanceMeters,routes.legs.steps.staticDuration,routes.travelAdvisory.tollInfo,routes.travelAdvisory.speedReadingIntervals';
const PLACE_FIELDS = 'id,displayName,formattedAddress,rating,userRatingCount,regularOpeningHours,websiteUri,nationalPhoneNumber,googleMapsUri,photos,evChargeOptions';
const hits = new Map();
const limited = ip => { const n = Date.now(), a = (hits.get(ip) || []).filter(t => n - t < 6e4); a.push(n); hits.set(ip, a); return a.length > (C.rateLimitPerMinute || 120); };
const send = (res, code, body, type = 'application/json', extra = {}) => {
  res.writeHead(code, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
async function readBody(req) { let d = ''; for await (const c of req) { d += c; if (d.length > 1e5) throw new Error('Body too large'); } return d ? JSON.parse(d) : {}; }
// Relay an upstream reply as JSON. Non-JSON replies (HTML error pages) become a JSON error naming the service.
async function relay(res, r, name) {
  const t = await r.text();
  try { JSON.parse(t); if (r.ok) return send(res, r.status, t); } catch (e) {}
  let m = 'HTTP ' + r.status; try { const j = JSON.parse(t); m = (j.error && (j.error.message || j.error)) || j.message || m; } catch (e) { const ti = /<title>([^<]{1,120})/i.exec(t); if (ti) m += ' (' + ti[1].trim() + ')'; }
  console.error(name + ' failed', r.status, m);
  return send(res, r.ok ? 502 : r.status, { error: { message: name + ': ' + m } });
}
const num = v => { v = Number(v); if (!Number.isFinite(v)) throw new Error('Bad number'); return v; };

async function api(req, res, p, u) {
  if (p === '/api/public-config') // browser-safe identifiers only (the Maps key must be referrer-restricted)
    return send(res, 200, { mapsKey: C.googleMapsBrowserKey || '', googleClientId: C.googleOAuthClientId || '', facebookAppId: C.facebookAppId || '' });
  if (p === '/api/routes' && req.method === 'POST') {
    const b = await readBody(req);
    const body = { origin: b.origin, destination: b.destination, intermediates: b.intermediates, departureTime: b.departureTime, travelMode: 'DRIVE', routingPreference: 'TRAFFIC_AWARE_OPTIMAL', extraComputations: ['TRAFFIC_ON_POLYLINE', 'TOLLS'], languageCode: 'en-US' };
    const r = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': C.googleServerKey, 'X-Goog-FieldMask': FM_ROUTE }, body: JSON.stringify(body) });
    return relay(res, r, 'Google Routes');
  }
  if (p === '/api/ocm') {
    const q = new URLSearchParams({ output: 'json', compact: 'true', verbose: 'false', maxresults: '80', distanceunit: 'KM', distance: '12', latitude: num(u.searchParams.get('latitude')), longitude: num(u.searchParams.get('longitude')), key: C.openChargeMapKey });
    // OCM sits behind Cloudflare, which rejects Node's default client headers; identify the app like a normal client.
    const r = await fetch('https://api.openchargemap.org/v3/poi?' + q, { headers: { 'User-Agent': 'EVSmartPlanner/1.0 (+https://github.com/y-aditiawarman/ev-smart-planner)', 'Accept': 'application/json', 'X-API-Key': C.openChargeMapKey || '' } });
    return relay(res, r, 'Open Charge Map');
  }
  if (p === '/api/places/nearby' && req.method === 'POST') {
    const b = await readBody(req);
    const r = await fetch('https://places.googleapis.com/v1/places:searchNearby', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': C.googleServerKey, 'X-Goog-FieldMask': PLACE_FIELDS.split(',').map(f => 'places.' + f).join(',') },
      body: JSON.stringify({ includedTypes: ['electric_vehicle_charging_station'], maxResultCount: 3, locationRestriction: { circle: { center: { latitude: num(b.lat), longitude: num(b.lng) }, radius: 250 } } }) });
    const j = await r.json(), list = j.places || [];
    return send(res, r.ok ? 200 : r.status, r.ok ? { place: list.find(x => x.evChargeOptions) || list[0] || null } : j);
  }
  if (p === '/api/places/autocomplete' && req.method === 'POST') { // search box suggestions for start, destination and stops
    const b = await readBody(req), q = String(b.q || '').slice(0, 120).trim();
    if (q.length < 2) return send(res, 200, { list: [] });
    const body = { input: q, languageCode: 'id', includedRegionCodes: ['id'] };
    if (typeof b.session === 'string' && /^[\w-]{8,64}$/.test(b.session)) body.sessionToken = b.session;
    if (b.lat != null && b.lng != null) body.locationBias = { circle: { center: { latitude: num(b.lat), longitude: num(b.lng) }, radius: 50000 } };
    const r = await fetch('https://places.googleapis.com/v1/places:autocomplete', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': C.googleServerKey }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const m = (j.error && (j.error.status + ': ' + j.error.message)) || 'HTTP ' + r.status; console.error('Places autocomplete failed', r.status, m); return send(res, r.status, { error: { message: 'Google Places: ' + m } }); }
    return send(res, 200, { list: (j.suggestions || []).filter(x => x.placePrediction).slice(0, 6).map(({ placePrediction: x }) => ({ id: x.placeId, main: (x.structuredFormat && x.structuredFormat.mainText || x.text || {}).text || '', sec: (x.structuredFormat && x.structuredFormat.secondaryText || {}).text || '' })) });
  }
  if (p === '/api/places/point') { // location of a chosen suggestion
    const id = u.searchParams.get('id') || '', s = u.searchParams.get('session') || '';
    if (!/^[\w-]{10,200}$/.test(id)) return send(res, 400, { error: 'Bad id' });
    const r = await fetch('https://places.googleapis.com/v1/places/' + id + (/^[\w-]{8,64}$/.test(s) ? '?sessionToken=' + s : ''), { headers: { 'X-Goog-Api-Key': C.googleServerKey, 'X-Goog-FieldMask': 'id,displayName,formattedAddress,location' } });
    const j = await r.json();
    return send(res, r.status, r.ok ? { place: j } : j);
  }
  if (p === '/api/places/at') { // name of the place nearest to a point tapped on the map
    const lat = num(u.searchParams.get('lat')), lng = num(u.searchParams.get('lng'));
    const r = await fetch('https://places.googleapis.com/v1/places:searchNearby', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': C.googleServerKey, 'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location' },
      body: JSON.stringify({ maxResultCount: 1, rankPreference: 'DISTANCE', languageCode: 'id', locationRestriction: { circle: { center: { latitude: lat, longitude: lng }, radius: 150 } } }) });
    const j = await r.json();
    return send(res, r.ok ? 200 : r.status, r.ok ? { place: (j.places || [])[0] || null } : j);
  }
  if (p === '/api/places/details') {
    const id = u.searchParams.get('id') || '';
    if (!/^[\w-]{10,200}$/.test(id)) return send(res, 400, { error: 'Bad id' });
    const r = await fetch('https://places.googleapis.com/v1/places/' + id, { headers: { 'X-Goog-Api-Key': C.googleServerKey, 'X-Goog-FieldMask': PLACE_FIELDS } });
    const j = await r.json();
    return send(res, r.status, r.ok ? { place: j } : j);
  }
  if (p === '/api/places/photo') {
    const name = u.searchParams.get('name') || '', w = Math.min(1200, Math.max(100, parseInt(u.searchParams.get('w')) || 640));
    if (!/^places\/[\w-]+\/photos\/[\w-]+$/.test(name)) return send(res, 400, { error: 'Bad photo name' });
    const r = await fetch('https://places.googleapis.com/v1/' + name + '/media?maxWidthPx=' + w, { headers: { 'X-Goog-Api-Key': C.googleServerKey } });
    if (!r.ok) return send(res, r.status, { error: 'Photo unavailable' });
    return send(res, 200, Buffer.from(await r.arrayBuffer()), r.headers.get('content-type') || 'image/jpeg', { 'Cache-Control': 'public, max-age=86400' });
  }
  return send(res, 404, { error: 'Not found' });
}

http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost'), p = decodeURIComponent(u.pathname);
    if (p.startsWith('/api/')) {
      if (limited(clientIp(req))) return send(res, 429, { error: 'Too many requests' });
      return await api(req, res, p, u);
    }
    const f = path.normalize(path.join(PUB, p === '/' ? 'index.html' : p)); // static files only from ./public
    if (!f.startsWith(PUB + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return send(res, 404, 'Not found', 'text/plain');
    return send(res, 200, fs.readFileSync(f), MIME[path.extname(f)] || 'application/octet-stream');
  } catch (e) { console.error(e.message); send(res, 500, { error: 'Server error' }); }
}).listen(C.port || 3000, C.host || '127.0.0.1', () => console.log('EV Smart Planner on http://' + (C.host || '127.0.0.1') + ':' + (C.port || 3000)));
