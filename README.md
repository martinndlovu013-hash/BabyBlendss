# BabyBlendss

Responsive BabyBlendss storefront built from the supplied HTML prototype. The original product artwork is preserved as embedded image data in `index.html`.

## Run locally

Serve this directory with any static HTTP server. The app has no build-time package dependency. Copy `config.example.js` to `config.js` and set the Supabase **publishable** key in the runtime config. Do not commit `config.js`, a `.env` file, a service-role key, iKhokha secrets, or Courier Guy credentials.

The public client only reads active products. Order creation and iKhokha signing happen in the existing `babyblendss-payments` Edge Function. Paid status is only accepted through its verified callback.

## Environment and rollout status

- Supabase project: `BabyBlendss` (`twmzzgirnwyfcpiwaaqd`), `eu-west-1`.
- Runtime browser config: Supabase URL and publishable key. The actual key is not committed.
- Existing payment function server secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `IKHOKHA_APP_ID`, `IKHOKHA_APP_SECRET`, `IKHOKHA_ENTITY_ID`, and `APP_BASE_URL`. Secret values must be set in Supabase, never in browser code.
- Delivery function expected by the storefront: `babyblendss-shipping`. It is not deployed. Courier Guy credentials and endpoint/account details are required before quotes, shipment booking, or tracking can be enabled.
- `babyblendss-payments` accepts browser-supplied `delivery_cents` and does not verify a Courier Guy quote. The storefront therefore blocks the payment request unless a future server-side quote verification token is returned. Do not bypass that guard or mark orders paid from the return URL.
- Database products currently have stock quantity `0`. The admin stock action is available only to a signed-in user whose server-managed `app_metadata.role` is `admin`.

## Admin

Open `/admin/`. Sign-in uses Supabase Auth; privileged operations go through the separate `babyblendss-admin` Edge Function and verify the server-managed admin claim. Never grant admin based on editable user metadata.

## Backend preservation

The existing tables, migration, and deployed `babyblendss-payments` function are preserved. The `babyblendss-admin` function is additive. No production rows are seeded, deleted, or rewritten by this project.
