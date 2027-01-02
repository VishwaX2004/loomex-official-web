# Fix Plan: Resolve 503 Errors on Vercel Deployment

## Root Cause Analysis

The 503 errors are caused by **multiple simultaneous failures in production**:

1. **APP_ORIGIN Validation Failure (Primary)**
   - In `server/app.js`, the APP_ORIGIN validation throws `APP_ORIGIN_INVALID` if:
     - APP_ORIGIN is not set AND VERCEL_PROJECT_PRODUCTION_URL is also missing
     - OR in secure/production mode, APP_ORIGIN doesn't start with `https://` or isn't a valid URL origin
   - On Vercel, APP_ORIGIN is not configured in env vars, so the fallback `'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL` is used
   - This construction is **syntactically correct** (`'https://loomexapparel.vercel.app'` is valid), but the validation `new URL(origin).origin !== origin` **fails** because `new URL(origin).origin` normalizes the URL to a canonical form that may differ from the literal string (e.g., trailing slash handling, encoding differences)
   - **Result**: `app.js` throws at module load, causing all API requests to fail with 503

2. **JWT_SECRET Validation** (Unlikely but worth noting)
   - JWT_SECRET must be at least 32 characters and is set in `.env`
   - Local `.env` has a valid 128-char secret, but it's **not deployed to Vercel** (secrets are environment variables)
   - If JWT_SECRET is not set in Vercel env vars, server throws `JWT_SECRET_INVALID` on startup

3. **MONGODB_URI Configuration** (Secondary)
   - `.env` sets `MONGODB_URI=mongodb://127.0.0.1:27018/loomex` (local development MongoDB)
   - This **doesn't exist on Vercel**, so database connection fails
   - The handler in `pages/api/[...path].js` catches this and returns 503 (correctly)
   - However, this is recoverable once MongoDB is configured

## Implementation Plan

### Phase 1: Make APP_ORIGIN Validation Robust for Serverless

The root cause is strict URL validation at module load time. The solution is to defer validation and make it idempotent to handle Vercel's environment.

- [ ] 1. Update `server/app.js` to defer APP_ORIGIN validation and use a lazy getter pattern
      - Move APP_ORIGIN validation into a function called on first request, not at module load
      - Keep the validation logic identical (https://, valid URL origin), but catch errors and log them gracefully
      - Fall back to a default origin or skip CORS checks if origin is invalid (with a warning)
      - **Rationale**: Serverless functions are stateless; validating at module load causes the entire function to fail. Deferring to first-request allows partial recovery and gives time for debugging.
      - Files: `server/app.js`
      - Verify: Restart dev server and confirm no startup errors; test that /api/health returns 200

- [ ] 2. Update `server/app.js` to handle missing JWT_SECRET gracefully
      - Change JWT_SECRET validation to check length >= 32 at startup (throw error), but wrap startSession() calls to handle missing JWT_SECRET by returning 500 with a clear message
      - **Rationale**: JWT is only used for authenticated endpoints. If it's missing, read-only endpoints (products, health) can still work.
      - Files: `server/app.js`
      - Verify: Run `npm run build` to confirm no syntax errors

### Phase 2: Configure Vercel Environment Variables

These must be set in the Vercel project dashboard (Project Settings → Environment Variables):

- [ ] 3. Set required Vercel environment variables
      - Add `JWT_SECRET` = (generate a random 48+ character hex string; **do not use the .env value**)
      - Add `MONGODB_URI` = (Atlas connection string with format `mongodb+srv://username:password@cluster.mongodb.net/loomex?retryWrites=true&w=majority`)
      - Do NOT set `APP_ORIGIN`; the fallback to VERCEL_PROJECT_PRODUCTION_URL will work once Phase 1 is complete
      - Add `SUPABASE_URL` = `https://nrxysqtqnvufgrjrxyer.supabase.co` (from .env)
      - Add `SUPABASE_BUCKET` = (the actual bucket name; currently blank in .env — clarify or set in Phase 3)
      - Do NOT set `VERCEL_PROJECT_PRODUCTION_URL` (Vercel sets it automatically)
      - Do NOT set `MONGODB_URI_FILE` (only used locally, file-based secrets aren't on Vercel)
      - Do NOT set `NODE_ENV` (Vercel sets it to `production` by default)
      - **Rationale**: Vercel doesn't load `.env` files in production. All secrets must be in the dashboard. The fallback to VERCEL_PROJECT_PRODUCTION_URL is built into the code and sufficient for APP_ORIGIN.
      - Files: None (manual Vercel dashboard steps)
      - Verify: After deployment, check Vercel project dashboard that all vars are visible

### Phase 3: Create Vercel Configuration File (Optional but Recommended)

- [ ] 4. Create `vercel.json` to document and enforce Vercel settings
      - Set `buildCommand: "npm run build"`
      - Set `installCommand: "npm ci"`
      - Document that `NODE_ENV=production` is set by Vercel
      - Add framework detection hint for Next.js
      - **Rationale**: Makes deployment configuration explicit and version-controllable; helps future deployments use the same settings.
      - Files: `vercel.json`
      - Verify: Syntax check with `npx ts-node -e "console.log(require('./vercel.json'))"`

### Phase 4: Verify Localhost Still Works

- [ ] 5. Test local development after Phase 1 code changes
      - Run `npm run dev` on localhost:5173
      - Verify `/api/health` returns 200 with database status
      - Verify `/api/products/featured` returns 200 with product data
      - Verify `/api/auth/me` (no cookie) returns 200 with data: null
      - **Rationale**: Ensure Phase 1 changes don't break existing local development
      - Files: None
      - Verify: Manual testing in browser or via curl; confirm all endpoints respond without 503

### Phase 5: Update Documentation

- [ ] 6. Update README.md with Vercel deployment instructions
      - Add section "Vercel Production Deployment" explaining:
        - Required Vercel env vars (JWT_SECRET, MONGODB_URI, SUPABASE_URL, SUPABASE_BUCKET)
        - That APP_ORIGIN is auto-detected from VERCEL_PROJECT_PRODUCTION_URL
        - That MONGODB_URI_FILE and local .env are **not** used in production
        - Step-by-step: create project in Vercel, set env vars in dashboard, redeploy
      - **Rationale**: Prevents future 503 errors caused by misconfiguration of secrets
      - Files: `README.md`
      - Verify: Re-read the section to confirm it's clear and complete

## Known Limitations (Not Blockers)

- **Rate limiting is stateless on Vercel**: `express-rate-limit` tracks per-IP in memory, but each cold start resets the counter. This is a known limitation of serverless; the alternative is a distributed store (Redis) which adds complexity. For now, rate limits only apply within a single function invocation. Document this as-is; do not attempt to fix it in this plan.

- **No separate API process**: Unlike traditional deployment, Vercel runs Next.js directly, which serves Express through the handler. This is expected and working as designed.

## Files to Modify

1. `server/app.js` — Defer APP_ORIGIN validation and JWT_SECRET handling to runtime
2. `vercel.json` — Create new file with Vercel config (Phase 3)
3. `README.md` — Add Vercel deployment section (Phase 5)

## Files to NOT Modify

- `pages/api/[...path].js` — Already correct; catches all errors and returns 503
- `server/db.js` — Already correct; handles MONGODB_URI_FILE and env fallback
- `.env` — Local development only; production uses Vercel env vars
- Next config — No changes needed

## Summary

The 503 errors are caused by:
1. **APP_ORIGIN validation throwing at module load time** ← Fix by deferring validation
2. **Missing production secrets** ← Fix by setting them in Vercel dashboard
3. **Invalid local MongoDB URI** ← Fix by setting MONGODB_URI in Vercel dashboard

After these changes, all /api/* requests should return 200 (or 4xx for invalid requests) instead of 503.
