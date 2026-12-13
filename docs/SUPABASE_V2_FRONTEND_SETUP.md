# LUXCHINA frontend v2 setup

The v2 checkout calls `create_order_v2`, which requires an authenticated Supabase user. The storefront uses Supabase Anonymous Auth so customers can place orders without an SMS code or password.

## Required Supabase setting

In the TEST Supabase project only:

1. Open **Authentication → Sign In / Providers**.
2. Find **Anonymous Sign-Ins** and enable it.
3. Save the setting.

Do not change Production until the branch has passed build checks and the complete checkout/tracking flow has been tested in the TEST project.

## Frontend behavior

- Checkout creates an anonymous session when there is no active session.
- The session is persisted by the Supabase client in the browser.
- `create_order_v2` validates products, stock, server-side prices, and an idempotency key.
- WhatsApp opens only after the database confirms that the order was saved.
- Guest tracking calls `track_order_v2` with the order number and phone.
- International cargo and local delivery are displayed separately. Unknown fees remain “to be determined”; the UI does not invent a delivery tariff.

## Important limitation

Anonymous Auth is not a recoverable customer account. If a customer clears browser data or changes device, they can still use the public order-number + phone tracking flow, but they do not automatically regain the anonymous account session.
