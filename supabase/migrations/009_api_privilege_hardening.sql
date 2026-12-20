-- LUXCHINA: tighten default table privileges and protect internal tables.
BEGIN;

-- RLS does not protect against TRUNCATE. Remove structural privileges from API roles
-- across all public tables; the frontend does not need these capabilities.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- Internal bookkeeping/rate-limit tables are only accessed by SECURITY DEFINER functions.
REVOKE ALL ON TABLE public.order_number_counters, public.track_rate_limits
  FROM PUBLIC, anon, authenticated;

-- Tracking history is readable only through its owner/admin RLS policy.
REVOKE ALL ON TABLE public.tracking_history FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.tracking_history TO authenticated;

-- Tracking statuses: public read, admin writes (enforced by RLS).
REVOKE ALL ON TABLE public.tracking_statuses FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.tracking_statuses TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.tracking_statuses TO authenticated;

-- Product weights: public read, admin writes (enforced by RLS).
REVOKE ALL ON TABLE public.product_weights FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.product_weights TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.product_weights TO authenticated;

-- Website settings: only whitelisted public rows are visible to guests.
REVOKE ALL ON TABLE public.website_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.website_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.website_settings TO authenticated;

-- Prevent these dangerous table privileges from being auto-granted on future tables.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM PUBLIC, anon, authenticated;

-- Cache auth.uid() once per statement in owner-scoped policies.
DROP POLICY IF EXISTS orders_customer_read ON public.orders;
CREATE POLICY orders_customer_read ON public.orders
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS order_items_customer_read ON public.order_items;
CREATE POLICY order_items_customer_read ON public.order_items
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id AND o.user_id = (SELECT auth.uid())
  ));

DROP POLICY IF EXISTS tracking_history_read ON public.tracking_history;
CREATE POLICY tracking_history_read ON public.tracking_history
  FOR SELECT TO authenticated
  USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = tracking_history.order_id AND o.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

COMMIT;
