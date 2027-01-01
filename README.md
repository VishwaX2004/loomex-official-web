# Loomex Apparel | Phase 1

Next.js App Router, React, Tailwind and Motion in app/. Account pages at /login and /register share Login.jsx. POST /api/auth/register requires a name, an email and a password of at least 12 characters (72 bytes maximum). It signs the new user in immediately. Email ownership is not verified. The /shop and /saved pages use GET /api/products for all active designs. Hearts store product IDs in browser local storage. /about presents the brand and artwork. The shared app/layout.jsx wraps all pages. In app/components, Shell.jsx owns navigation and the session. Home.jsx contains the carousel, cards and collections. Login.jsx handles the form. Public assets are in public. Replace Art with a model viewer only when real models exist. The current mockups are flat front and back images.

server/app.js contains the Express routes and protections. db.js loads the single root .env and defines the Mongoose models. server.js starts the API and retries failed initial connections. user.js creates development accounts. catalog.js imports the ten supplied previews. test.js runs against an isolated temporary MongoDB.

## Windows development

Use Node 22.18+ or a compatible newer LTS release with npm. From PowerShell, on a fresh copy only:

    Set-Location D:\Devlopment\Loomex\web
    npm.cmd ci
    if (!(Test-Path .env)) { Copy-Item .env.example .env }
    node -e "const f=require('fs'),s=f.readFileSync('.env','utf8');if(/^JWT_SECRET=\s*$/m.test(s))f.writeFileSync('.env',s.replace(/^JWT_SECRET=[ \t]*$/m,'JWT_SECRET='+require('crypto').randomBytes(48).toString('hex')))"

The original workspace already has dependencies and configuration. Do not overwrite its .env. Run these from the root when the servers are stopped:

    npm.cmd run dev

Open http://localhost:5173 and /login. Next.js proxies /api to Express on 127.0.0.1 using API_PORT. Use localhost exactly. To create a user in the configured development database, open a second terminal in the root:

    npm.cmd run user

Enter a name, unique email and masked password (at least 12 characters, at most 72 UTF-8 bytes). Only the bcrypt hash is stored. Development only. Do not point this command at a production database.

## One root .env

- NODE_ENV=development, API_PORT=5000, APP_ORIGIN=http://localhost:5173 without a trailing slash. The browser always uses /api. Rebuild if API_PORT changes.
- JWT_SECRET must be a private random value of at least 32 characters. Rotating it invalidates all sessions.
- MONGODB_URI_FILE optionally points to a protected file containing the Atlas URI. This takes precedence and selects database loomex. The original workspace uses this option with the OpenBot Vault. Keep it blank to use MONGODB_URI instead. Never commit secrets or place them in NEXT_PUBLIC_ fields.
- SUPABASE_URL is the project base URL and SUPABASE_BUCKET the public image bucket name. Both are optional. Manual public image delivery needs no API key. Restart after configuration changes.

## MongoDB

For Atlas create a cluster, grant a dedicated database user read/write access to loomex, allow your IP and configure its driver URI with database name loomex. URL-encode password characters. For local development leave MONGODB_URI_FILE blank and use the example loopback URI. Run npm.cmd run mongo in a separate terminal before dev. The helper downloads MongoDB the first time, binds only to 127.0.0.1:27018 and stores development data in .mongo. No authentication, local development only.

Run npm.cmd run catalog once for an empty development database if you want the ten real image previews. Existing matching names are skipped. No prices or stock are inferred. The original Atlas database already has these records.

## Images and products

1. In the Supabase dashboard create a project or open your project. Under Storage create a bucket for public marketing assets. Enable public reads only for intentionally public images. Keep uploads, changes and deletions restricted to authorized staff.
2. Upload public/logo.png at the bucket root as logo.png. Set SUPABASE_URL and SUPABASE_BUCKET and restart. The header uses the public URL returned by /api/health with a local fallback.
3. Product images are served only from the public Supabase images bucket. Upload to products/loomex/ with matching slug-768.webp and slug-1536.webp names. Store the larger public URL in imageUrls. The hero and collections use the same naming convention. Configure the public bucket path in app/productImages.js. The local logo is separate.
4. In Atlas Data Explorer or Compass open loomex.products. Edit each matching document, replacing imageUrls with an array containing its public URL first. Set numeric price in major units, three-letter uppercase currency and preview false when confirmed. Set active false to hide a piece. Use actual values only.
5. For new records supply name, category, description, price, currency, imageUrls, active, preview, optional badge and createdAt/updatedAt dates. Direct database writes bypass Mongoose validation. The newest 12 active records appear. Reload the page to check. Empty results display Products coming soon.

## Checks and deployment

    npm.cmd test
    npm.cmd run build
    npm.cmd start

Tests download a MongoDB binary on first use. They never use Atlas. Next.js builds into .next. Stop dev before start. Both commands launch Next.js on localhost:5173 and Express on the internal port. For production use NODE_ENV=production, a new secret, a same-origin HTTPS reverse proxy to the loopback server and the exact HTTPS APP_ORIGIN. Configure trusted proxy hops for the actual deployment before relying on IP limits behind a proxy. Multiple instances require a shared rate-limit store.

GET /api/health reports database readiness and the logo URL. GET /api/products/featured returns active records. GET /api/auth/me returns a user or null. POST /api/auth/login and /logout require same-origin JSON and X-Loomex: 1. No cross-origin access is enabled. Login is limited to ten attempts per IP per 15 minutes. The HTTP-only Strict cookie expires after two hours. Logout clears the browser cookie. A previously copied token remains valid until expiry.

For database errors check the Vault path or URI, IP access, DNS and database permissions. For 403 check origin, scheme and port. For 429 wait 15 minutes. If a port is occupied check for an existing dev process before starting another. For missing images verify capitalization, public reads and direct URL access. Keep credentials out of logs, screenshots and source archives.




The /contact form posts to /api/contact. Review messages in the inquiries collection of the configured MongoDB database. No email notifications are sent.
