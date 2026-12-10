# Anylytics server

Requires Node.js 22.12 or later and a running MongoDB instance. From this folder, copy `.env.example/.env` to `.env` if it is missing. The local defaults target MongoDB at `127.0.0.1:27017`. For a hosted instance, set `MONGODB_URI` to the connection string.

Run `npm ci` and `npm run dev`. Visit http://localhost:5000/api/health to check readiness. The server connects to MongoDB before opening the HTTP listener. The health endpoint returns HTTP 503 if MongoDB disconnects after startup.

On your backend host, set the variables documented in `.env.example/.env`, including `NODE_ENV=production` and `CLIENT_ORIGIN` set to the deployed frontend origin without a trailing slash. Use `npm ci --omit=dev` to install dependencies and `npm start` to launch the API.

Under `src/`, routes map requests to controllers, models handle data access, and configuration owns the MongoDB connection. `app.js` creates the Express app independently of the listener.

## Authentication

Public signup grants access to the Clients workspace. Set `INTERNAL_SIGNUP_CODE` to a randomly generated secret of at least 24 characters to enable Internal signup, then enter it in the optional code field during signup. Store the code in the backend environment and share it only with trusted Internal users. Rotating the code controls new registrations. Existing Internal accounts retain their access.

Login accounts are separate from the existing User and Role directory. Internal accounts can access project reports and the user and role management APIs. Clients accounts have no access to those endpoints. Sessions use an HTTP-only cookie and expire after seven days.

For production, serve the frontend and API over HTTPS, set `NODE_ENV=production`, and set `CLIENT_ORIGIN` to the exact frontend origin. Prefer hosts on the same site for cookie compatibility. If the frontend and API are on different sites, set `CROSS_SITE_COOKIES=true` and ensure browser policy permits cross-site cookies. Set `TRUST_PROXY_HOPS` only when the reverse-proxy topology has a known, consistent hop count. Login and signup limits are tracked per server instance.

For Netlify and Render, use the Netlify rewrite described in the client README and set `CROSS_SITE_COOKIES=false` on Render. Set `MONGODB_URI`, `NODE_ENV=production`, and `CLIENT_ORIGIN` in the Render service environment. Render supplies `PORT`. Use `npm ci` as the build command, `npm start` as the start command, and `/api/health` as the health check path.
