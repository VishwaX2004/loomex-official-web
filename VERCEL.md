# Vercel deployment

Use the Next.js preset and the directory containing package.json, pages, app and server as the project root. Leave the output directory on automatic. Remove any dashboard rewrites that send /api to localhost. Deploy the full project, including pages/api/[...path].js.

Set production environment variables in the Vercel project before deploying.

- APP_ORIGIN must be https://loomexapparel.vercel.app without a trailing slash.
- MONGODB_URI must contain the Atlas connection string with /loomex as the database path before the query string. Allow the deployment to connect to Atlas.
- JWT_SECRET must be a private random secret of at least 32 characters.
- SUPABASE_URL must be the existing project URL.
- SUPABASE_BUCKET must be images.
- LOOMEX_SUPABASE_SECRET_KEY is the server-only key for uploads.

Leave MONGODB_URI_FILE and LOOMEX_SUPABASE_SECRET_KEY_FILE unset on Vercel. They refer to local files. Never commit credentials. Redeploy after changes.

Check /api/health for database readiness, /api/auth/me for a guest response, /api/products and /api/products/featured for catalog data. Admin requests must still require a valid admin session.
