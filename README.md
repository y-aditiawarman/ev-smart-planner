# EV Smart Planner

1. `cp config.example.json config.json`, fill in the keys, then `chmod 600 config.json` (only the app owner can read it).
2. `node server.js` (Node 18+). Put it behind HTTPS (Google and Facebook login need HTTPS, except on localhost).
3. Keep `config.json` outside `public/`. The server only serves `public/` and never exposes the secret keys.

Keys: `googleServerKey` (Routes, Places) and `openChargeMapKey` stay on the server. `googleMapsBrowserKey`, `googleOAuthClientId` and `facebookAppId` are public identifiers by design; restrict them by domain.
Login is client-side: saved trips and vehicle profiles are stored per user in the browser. For sync across devices, add a database behind a server-verified login.
