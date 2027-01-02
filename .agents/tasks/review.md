# Address review findings for Vercel 503 fix

The second pass addresses the vercel.json configuration issues flagged in the prior review. The redundant `NODE_ENV` and undocumented `regions` setting are removed, and the environment checklist now explicitly warns about the requirement for Vercel to set `VERCEL_PROJECT_PRODUCTION_URL`. The core fix (deferring APP_ORIGIN validation to request time) remains intact and sound.

Watch for:
- **Vercel autodeploy assumption**: The env-checklist now explicitly requires `VERCEL_PROJECT_PRODUCTION_URL` to be set by Vercel. On misconfigured projects where this variable is undefined, POST requests fail silently with 403. This is documented but worth confirming in deployment checklist. **confirmed** — lines 59–61 in env-checklist.md.

**Verdict**: APPROVED

---

## What changed in this pass

**vercel.json cleanup**: Removed the redundant `env.NODE_ENV: "production"` (Vercel sets this automatically) and the undocumented `regions: ["iad1"]` constraint. The latter pinned deployment to US East without justification and should not have been there without explicit user intent. This allows Vercel to route functions to the nearest available region.

**env-checklist enhancements**: Now explicitly calls out that `VERCEL_PROJECT_PRODUCTION_URL` is critical and automatically set by Vercel. Warns what happens if this variable is undefined (POST requests fail with 403), directly addressing the prior review concern about silent failures. Added troubleshooting step for "POST requests failing with 403" that guides users through verification and redeploy.

**app.js error message**: Updated `validateAndGetOrigin()` error message to mention both APP_ORIGIN and VERCEL_PROJECT_PRODUCTION_URL when origin is missing, making the diagnostic message more useful.

The actual 503 fix (deferred APP_ORIGIN validation, JWT_SECRET validation at load time) remains unchanged. Security properties are all intact: CORS still enforced on POST, JWT still validated, cookies still httpOnly/secure in production, rate limiting and input validation still active.

<details>
<summary>Files changed</summary>

- **vercel.json** — Removed redundant `env.NODE_ENV` and undocumented `regions: ["iad1"]` setting; kept essential configuration (build, install, framework, maxDuration).
- **.agents/tasks/env-checklist.md** — Enhanced VERCEL_PROJECT_PRODUCTION_URL documentation; added explicit warning about undefined fallback scenario; added troubleshooting step for POST 403 failures; improved error message clarity.
- **server/app.js** — Updated error message in `validateAndGetOrigin()` to mention both APP_ORIGIN and VERCEL_PROJECT_PRODUCTION_URL when origin is missing.

</details>
