# Customer product requests

The homepage has a “Добавить свой товар” / “Маҳсулоти худро илова кунед” form.
Customers can send an item photo, a product URL, or both, along with their name,
WhatsApp phone number, and optional size/color/quantity notes.

Requests are stored in `public.customer_product_requests`. Uploaded images are
stored in the private `customer-product-requests` bucket (JPG, PNG, WEBP, max 5 MB).
Only admins can read requests and create short-lived signed image URLs. Admins can
change request status to new, contacted, or closed.

The database migration is applied to the TEST Supabase project only. Do not apply
it to Production until the TEST form and admin inbox have been verified.
