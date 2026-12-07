# EV Smart Planner

1. `cp config.example.json config.json`, fill in the keys, then `chmod 600 config.json` (only the app owner can read it).
2. `node server.js` (Node 18+). Put it behind HTTPS (Google and Facebook login need HTTPS, except on localhost).
3. Keep `config.json` outside `public/`. The server only serves `public/` and never exposes the secret keys.

Keys: `googleServerKey` (Routes, Places) and `openChargeMapKey` stay on the server. `googleMapsBrowserKey`, `googleOAuthClientId` and `facebookAppId` are public identifiers by design; restrict them by domain.
Login is client-side: saved trips and vehicle profiles are stored per user in the browser. For sync across devices, add a database behind a server-verified login.

## Deploy on Render

`render.yaml` defines a free Node web service. In Render: New > Blueprint, pick this repo, and fill in the secret values when asked.
Keys come from environment variables, never from a committed file:
`GOOGLE_SERVER_KEY`, `GOOGLE_MAPS_BROWSER_KEY`, `OPEN_CHARGE_MAP_KEY`, `GOOGLE_OAUTH_CLIENT_ID`, `FACEBOOK_APP_ID` (optional `RATE_LIMIT_PER_MINUTE`).
Environment variables override `config.json`; Render's `PORT` is picked up automatically. After the first deploy, add the `https://<name>.onrender.com` domain to the Maps browser key's referrer list, the Google OAuth authorized origins and the Facebook app domains.
