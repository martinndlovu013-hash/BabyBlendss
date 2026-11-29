# Payment and delivery integration notes

## Supabase and orders

The browser reads only active product rows. It sends product slugs and quantities to the existing `babyblendss-payments` function; the function looks up prices and stock in Supabase and creates order items. Its callback path checks iKhokha's app ID and HMAC signature before changing payment status.

The deployed function currently accepts `delivery_cents` from the caller without checking it against a Courier Guy quote. The storefront requires a server quote and a server verification token before invoking payments. Do not remove that guard until the payment endpoint validates the quote amount and destination itself, or an additive server-side checkout endpoint does so.

## iKhokha

The existing function's implementation follows iK Pay API's payment-link flow: it signs `path + serialized body` with HMAC-SHA256, calls the iKhokha payment-link endpoint, and handles the signed callback. The app ID, app secret, entity ID, and base URL belong in Supabase function secrets only.

Before accepting a live payment, verify the deployed function's secrets in Supabase and run an iKhokha sandbox transaction. Do not test with a real payment or treat the browser return URL as proof of payment.

## The Courier Guy / ShipLogic

The frontend adapter calls a server-only `babyblendss-shipping` function with actions for a locker quote, shipment creation, and tracking. No such function is deployed yet, and the storefront blocks payment when a verified quote is unavailable.

The official Locker API guide documents pickup points at `GET /pickup-points?type=locker` and rates at `GET /rates`; locker quotes use pickup-point IDs and the provider `tcg-locker`. The current project does not yet have the account token, seller pickup locker, shipment parcel dimensions/weight, confirmed service level, or full shipment/tracking endpoint contract. Obtain those from the merchant's Courier Guy/ShipLogic account and its current API guide before implementing or activating requests.

The shipping function must keep credentials server-side, calculate rates from provider responses, persist shipment/tracking metadata in the existing `shipments` table, and reject shipment booking until payment is verified. No database schema changes are needed for the fields currently present.

## Admin

The additive `babyblendss-admin` function authorizes only a Supabase user with server-managed `app_metadata.role = "admin"`. The user-facing admin page requires an existing Supabase Auth account with that claim. The claim must be granted by a trusted project administrator, never accepted from `user_metadata` or form data.
