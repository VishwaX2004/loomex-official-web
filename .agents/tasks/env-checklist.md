# Vercel Environment Variables Checklist

This document lists every environment variable that MUST be set in Vercel project settings for the app to work correctly.

## Required Environment Variables

These variables **must** be set in your Vercel project dashboard (Project Settings → Environment Variables → Production):

### JWT_SECRET
- **Description**: Secret key for signing JWT session tokens. Must be at least 32 characters.
- **Type**: String
- **Example**: `a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0e1f2`
- **Generation**: Generate a random 48+ character hex string using: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- **Security**: Never commit this to version control. Generate a unique value for production.
- **Status**: ⚠️ **REQUIRED** — without it, authentication endpoints return 500 errors

### MONGODB_URI
- **Description**: MongoDB connection string for production database. Must point to a cloud MongoDB (e.g., Atlas).
- **Type**: String
- **Example**: `mongodb+srv://username:password@cluster-name.mongodb.net/loomex?retryWrites=true&w=majority`
- **How to get**:
  1. Create a MongoDB Atlas cluster at https://www.mongodb.com/cloud/atlas
  2. Create a database user with a strong password
  3. Copy the connection string from the Atlas dashboard and replace placeholders with your credentials
- **Status**: ⚠️ **REQUIRED** — without it, database operations fail and API returns 503

### SUPABASE_URL
- **Description**: URL of your Supabase project. Used for image/avatar storage.
- **Type**: String
- **Example**: `https://nrxysqtqnvufgrjrxyer.supabase.co`
- **How to get**:
  1. Go to your Supabase project settings: https://app.supabase.com/projects
  2. Copy the "URL" from the project settings page
- **Status**: ⚠️ **REQUIRED** — without it, image uploads don't work; the API returns errors

### SUPABASE_BUCKET
- **Description**: Name of the Supabase storage bucket where avatars are uploaded.
- **Type**: String
- **Example**: `loomex-avatars` (or whatever your bucket is named)
- **How to get**:
  1. In your Supabase project, go to Storage
  2. Create a bucket if one doesn't exist, or copy the name of an existing bucket
- **Status**: ⚠️ **REQUIRED** — without it, image uploads fail

### LOOMEX_SUPABASE_SECRET_KEY
- **Description**: Supabase service role key for server-side image operations.
- **Type**: String
- **Example**: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...` (very long base64-encoded JWT)
- **How to get**:
  1. In your Supabase project, go to Settings → API
  2. Copy the "service_role" secret (under "JWT Secret", it's a different key than the anon key)
- **Status**: ⚠️ **REQUIRED** — without it, server-side image operations fail

## Optional Environment Variables

These are set automatically by Vercel and should NOT be manually configured:

- **NODE_ENV**: Automatically set to `production` on Vercel; do not override
- **VERCEL_PROJECT_PRODUCTION_URL**: Automatically set by Vercel to your project's domain (e.g., `loomexapparel.vercel.app`); used as fallback for APP_ORIGIN. **This MUST be set by Vercel for the app to work.** If deployment fails with 503 errors on POST requests without this, verify your Vercel project exists and is properly connected.
- **VERCEL_ENV**: Automatically set by Vercel; indicates the environment (production, preview, development)

## Variables NOT Used in Production

These are development-only and should NOT be set in Vercel:

- **APP_ORIGIN**: Do NOT set this; the fallback to `VERCEL_PROJECT_PRODUCTION_URL` is sufficient. If `VERCEL_PROJECT_PRODUCTION_URL` is undefined (rare), the app will return 403 "Request origin or format rejected" on all POST requests. This is a sign of a misconfigured Vercel deployment.
- **MONGODB_URI_FILE**: Only used locally for file-based secrets; Vercel uses direct env vars
- Any `.env` local variables are NOT loaded in production; they must be set individually in Vercel

## Setup Instructions

1. Go to your Vercel project dashboard: https://vercel.com/dashboard
2. Select your project
3. Go to Settings → Environment Variables
4. For each **Required** variable above:
   - Click "Add"
   - Paste the variable name (e.g., `JWT_SECRET`)
   - Paste the value
   - Select "Production" (and optionally "Preview" if you want the same value in preview deployments)
   - Click "Save"
5. After adding all variables, redeploy: go to Deployments → select the latest deployment → click "Redeploy"
6. Wait for the build to complete
7. Test the endpoints:
   - `/api/health` — should return 200 with `{"data":{"database":true}}`
   - `/api/products/featured` — should return 200 with product data
   - `/api/auth/me` (without login) — should return 200 with `{"data":null}`

## Troubleshooting

If you see 503 errors after setting these variables:

1. **Check Vercel Logs**: Go to Deployments → select the deployment → view "Function Logs"
   - Look for `API handler error` messages with error codes like `JWT_SECRET_INVALID` or `APP_ORIGIN_INVALID`

2. **Verify Variables Are Set**: In Vercel project settings, confirm all required variables are visible under Environment Variables

3. **POST Requests Failing with 403 "Request origin or format rejected"**:
   - This indicates `VERCEL_PROJECT_PRODUCTION_URL` is undefined (very rare; sign of misconfigured Vercel deployment)
   - Verify your Vercel project is properly created and connected to your GitHub repository
   - Try redeploying: go to Deployments → select the latest → click "Redeploy"
   - Check that your project domain is set correctly in Vercel project settings

4. **Redeploy**: After updating variables, deployments may need a manual redeploy to pick them up:
   - Go to Deployments → select the latest → click "Redeploy"

5. **Check Variable Formats**:
   - MONGODB_URI must be a valid Atlas connection string (starts with `mongodb+srv://`)
   - SUPABASE_URL must start with `https://`
   - JWT_SECRET must be at least 32 characters

6. **Check Expiration**: Supabase API keys don't expire by default, but if you've rotated them, update them in Vercel as well

## Notes

- All required variables must be set **before** requests to protected endpoints will work
- The API is stateless; each request independently validates these variables
- Rate limiting is per-function-invocation on Vercel (not persistent across cold starts)
- Maximum function duration is 30 seconds (see `vercel.json`); this is enough for most requests but may timeout on the first cold start
