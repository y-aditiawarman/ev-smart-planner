# EV Smart Planner

1. `cp config.example.json config.json`, fill in the keys, then `chmod 600 config.json` (only the app owner can read it).
2. `node server.js` (Node 18+). Put it behind HTTPS (Google and Facebook login need HTTPS, except on localhost).
3. Keep `config.json` outside `public/`. The server only serves `public/` and never exposes the secret keys.

Keys: `googleServerKey` (Routes, Places) and `openChargeMapKey` stay on the server. `googleMapsBrowserKey`, `googleOAuthClientId` and `facebookAppId` are public identifiers by design; restrict them by domain.
Sign-in is verified on the server (Google and Facebook tokens are checked against your client and app IDs) and gives a session cookie that lasts 1 day or until sign-out, for guests too.
Signed-in users' vehicle profiles and saved trips are stored on the server, so they follow the account across devices.

## Storage

Set `DATABASE_URL` to a Postgres connection string to keep saved vehicles and trips permanently. This app uses a free [Neon](https://neon.com) database (linked in `.neon` and `neon.ts`); use the pooled connection string (host ends in `-pooler`). Neon does not pause or delete projects for inactivity.
Locally: `neon login`, then `neon deploy` writes the connection strings to `.env.local` (gitignored). Start with `node --env-file=.env.local server.js`.
The app creates its one table (`kv`) on start. Without `DATABASE_URL`, data goes to `data/store.json`, which is fine locally but is wiped on every redeploy or restart on Render's free plan.
Optional `SESSION_SECRET` signs session cookies; without it the app generates one and keeps it in storage.

## Deploy on Render

`render.yaml` defines a free Node web service. In Render: New > Blueprint, pick this repo, and fill in the secret values when asked.
Keys come from environment variables, never from a committed file:
`GOOGLE_SERVER_KEY`, `GOOGLE_MAPS_BROWSER_KEY`, `OPEN_CHARGE_MAP_KEY`, `GOOGLE_OAUTH_CLIENT_ID`, `FACEBOOK_APP_ID`, `DATABASE_URL` (optional `RATE_LIMIT_PER_MINUTE`, `SESSION_SECRET`).
The build command is `npm install` (it installs the Postgres driver).
Environment variables override `config.json`; Render's `PORT` is picked up automatically. After the first deploy, add the `https://<name>.onrender.com` domain to the Maps browser key's referrer list, the Google OAuth authorized origins and the Facebook app domains.
