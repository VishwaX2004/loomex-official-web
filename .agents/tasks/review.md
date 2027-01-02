# Fix Vercel 503 errors via deferred APP_ORIGIN validation

This change addresses recurring 503 errors on Vercel by deferring APP_ORIGIN validation from module load time to request time, improving JWT_SECRET error handling, and configuring Vercel function timeouts. The core problem was that serverless functions fail entirely if thrown during module initialization, preventing graceful error handling. The fix defers validation to request handlers where errors can be returned cleanly, maintains JWT_SECRET validation at load time since it's genuinely required for all auth endpoints, and provides a comprehensive environment checklist for production deployment.

Watch for:
- **Incomplete origin validation**: The `validateAndGetOrigin()` function catches errors but returns 403 for any validation failure on POST requests. While this prevents origin bypass, it also masks misconfigurations (missing APP_ORIGIN when VERCEL_PROJECT_PRODUCTION_URL is undefined). **likely** — confirmed by code inspection at lines 46–74 in server/app.js.
- **Fallback URL construction assumes Vercel schema**: The code builds `https://${VERCEL_PROJECT_PRODUCTION_URL}` at runtime without validating that VERCEL_PROJECT_PRODUCTION_URL is populated. On non-Vercel platforms or failed deployments, this could be undefined, causing the origin check to fail silently. **likely** — confirmed by code inspection; no assertion that VERCEL_PROJECT_PRODUCTION_URL exists before use.
- **GET requests bypass origin validation**: Origin and format validation only applies to POST requests. GET requests are not validated, which is intentional but worth noting for cross-origin policy. **confirmed** — code at lines 101–122 in server/app.js explicitly checks `if (req.method === "POST")`.
- **Module-level JWT_SECRET throw remains**: JWT_SECRET validation still throws at module load, which will cause a 503 on startup if not set. This is necessary but means the error won't be caught by the API handler's try-catch. **confirmed** — line 27 in server/app.js throws synchronously.

**Verdict**: NEEDS_CHANGES

---

<details>
<summary>Issues (4)</summary>

1. **Origin validation masking for undefined VERCEL_PROJECT_PRODUCTION_URL** — If APP_ORIGIN is not set and VERCEL_PROJECT_PRODUCTION_URL is undefined, the origin validation will fail silently, returning 403 to all POST requests. The checklist should explicitly warn that one of APP_ORIGIN or VERCEL_PROJECT_PRODUCTION_URL must be populated.

2. **Incomplete error surface in API handler** — The API handler logs errors but doesn't distinguish between validation failures (APP_ORIGIN_INVALID) and other errors (database, import failures). Missing errors on startup (JWT_SECRET_INVALID thrown at module load) won't reach the error handler, so the user sees a bare 503 without context. Consider adding a startup health check that validates both JWT_SECRET and APP_ORIGIN before serving requests.

3. **vercel.json NODE_ENV redundant** — The `env` section sets `NODE_ENV: "production"`, but Vercel automatically sets NODE_ENV to production on all deployments. This is not harmful but is unnecessary configuration clutter.

4. **Session creation still vulnerable to JWT_SECRET absence** — The `startSession()` function checks JWT_SECRET again at runtime (lines 197–200), which is defensive but indicates the initial module-level check may not be sufficient if the environment is misconfigured between deployments. The check is good practice but the need for it suggests the configuration path is fragile.

</details>

<details>
<summary>Details</summary>

## APP_ORIGIN validation deferred to request time

The original implementation threw during module load if APP_ORIGIN was invalid, causing a 503 on startup. The fix moves validation into a `validateAndGetOrigin()` function (lines 35–74) that caches the result and validates only at request time, where errors can be caught and logged. The function constructs the origin from APP_ORIGIN or falls back to `https://${VERCEL_PROJECT_PRODUCTION_URL}`, then asserts it exists, starts with https in production, and is in canonical form (`scheme://host[:port]`).

This is essential for Vercel because serverless functions cannot fail during module load without triggering a 503; deferring to request time makes the error recoverable.

The implementation has a gap: if APP_ORIGIN is missing and VERCEL_PROJECT_PRODUCTION_URL is undefined, the middleware catches the error and returns 403 ("Request origin or format rejected"), masking a configuration problem. The checklist advises not setting APP_ORIGIN in Vercel and using the fallback, but doesn't warn what happens if that fallback is also undefined.

## JWT_SECRET validation at module load remains

JWT_SECRET is validated synchronously at module load (line 27) and thrown if missing or under 32 characters. This is appropriate because JWT_SECRET is required for all auth endpoints. The same check is performed again in `startSession()` at runtime (lines 197–200), which is redundant but provides defensive fallback.

## Middleware origin validation for POST requests

POST requests trigger origin validation via a try-catch block (lines 101–122). Any error from `validateAndGetOrigin()` is caught and logged, then a 403 is returned to all clients. This prevents origin bypass but also masks misconfigurations: a missing APP_ORIGIN manifests as "Request origin or format rejected" rather than something diagnostic. GET requests bypass this validation entirely.

## Error logging in API handler

The handler's catch block now logs error code and message in addition to stage and name. This surfaces errors like `JWT_SECRET_INVALID` to Vercel function logs, aiding diagnosis. However, errors thrown during module load (`import("../../server/app.js")`) at the "application" stage are caught but logged only as a 503; there's no custom error message. This is acceptable since JWT_SECRET is a hard requirement.

## Vercel configuration and timeouts

A new `vercel.json` sets:
- `buildCommand` and `installCommand`: explicitly set (these are Next.js defaults; explicit config is not necessary)
- `framework: "nextjs"`: identifies framework for Vercel auto-detection
- `functions.pages/api/[...path].js.maxDuration: 30`: sets timeout to 30 seconds (Vercel Pro default; defensive but not required)
- `env.NODE_ENV: "production"`: redundant; Vercel always sets this on deployments
- `regions: ["iad1"]`: pins to US East (behavioral change not mentioned in commit message; previously unspecified)

The `maxDuration: 30` is reasonable given that API endpoints are typically fast and 30 seconds provides buffer for cold starts.

## Environment variables documentation

The new `env-checklist.md` documents required variables (JWT_SECRET, MONGODB_URI, SUPABASE_URL, SUPABASE_BUCKET, LOOMEX_SUPABASE_SECRET_KEY), how to obtain them, and troubleshooting steps. It correctly identifies JWT_SECRET and MONGODB_URI as hard requirements and references error codes like `JWT_SECRET_INVALID` thrown in the code.

Gap: The checklist advises not setting APP_ORIGIN in Vercel and using the VERCEL_PROJECT_PRODUCTION_URL fallback, but doesn't warn what happens if that fallback is undefined (POST requests fail with 403 and no diagnostic signal).

## Verdict on fixes and concerns

The core fix is sound: deferring APP_ORIGIN validation to request time unblocks 503 startup failures on Vercel. JWT_SECRET validation at module load is appropriate. Error logging is improved.

Remaining issues:
1. Fallback origin construction assumes VERCEL_PROJECT_PRODUCTION_URL is populated, but does not assert this; silent POST failure is confusing.
2. The vercel.json `regions: ["iad1"]` change is unmentioned in the commit message and changes deployment behavior.
3. The `NODE_ENV` in vercel.json is redundant.

</details>

## File map

<details>
<summary>Files changed</summary>

- **server/app.js** — Moved APP_ORIGIN validation to runtime via `validateAndGetOrigin()` function; added runtime check in `startSession()`; wrapped POST middleware origin validation in try-catch; improved error logging.
- **pages/api/[...path].js** — Enhanced error logging to include error code and message; changed error stage label from "API startup failed" to "API handler error".
- **vercel.json** (new) — Configured build command, framework, function timeout, and deployment region; redundantly set NODE_ENV to production.
- **.agents/tasks/env-checklist.md** (new) — Comprehensive guide to required environment variables, how to obtain them, and troubleshooting steps.

</details>
