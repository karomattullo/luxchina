-- LUXCHINA: complete the final tracking stage.
-- Apply to TEST first. This migration is idempotent and does not rewrite existing orders.

UPDATE public.tracking_statuses
   SET is_active = true
 WHERE code = 'completed';

CREATE OR REPLACE FUNCTION public.admin_set_tracking_status(
  p_order_id uuid,
  p_status_id uuid,
  p_public_note text DEFAULT NULL::text,
  p_is_correction boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_order  public.orders%rowtype;
  v_target public.tracking_statuses%rowtype;
  v_cur    int;
  v_next   int;
  v_note   text := nullif(btrim(coalesce(p_public_note, '')), '');
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT * INTO v_order
    FROM public.orders
   WHERE id = p_order_id
   FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
  IF v_order.status = 'cancelled' THEN RAISE EXCEPTION 'order_cancelled'; END IF;

  SELECT * INTO v_target
    FROM public.tracking_statuses
   WHERE id = p_status_id;

  IF NOT FOUND THEN RAISE EXCEPTION 'status_not_found'; END IF;
  IF NOT v_target.is_active THEN RAISE EXCEPTION 'status_inactive'; END IF;
  IF v_note IS NOT NULL AND char_length(v_note) > 500 THEN
    RAISE EXCEPTION 'note_too_long';
  END IF;

  SELECT s.sort_order INTO v_cur
    FROM public.tracking_history h
    JOIN public.tracking_statuses s ON s.id = h.status_id
   WHERE h.order_id = p_order_id
   ORDER BY h.created_at DESC, h.seq DESC
   LIMIT 1;

  IF v_cur IS NOT NULL AND v_target.sort_order = v_cur THEN
    RAISE EXCEPTION 'already_in_status';
  END IF;

  IF coalesce(p_is_correction, false) THEN
    IF v_note IS NULL OR char_length(v_note) < 3 THEN
      RAISE EXCEPTION 'correction_note_required';
    END IF;
  ELSE
    IF v_cur IS NULL THEN
      SELECT min(s.sort_order) INTO v_next
        FROM public.tracking_statuses s
       WHERE s.is_active;
    ELSE
      SELECT min(s.sort_order) INTO v_next
        FROM public.tracking_statuses s
       WHERE s.is_active AND s.sort_order > v_cur;
    END IF;

    IF v_next IS NULL THEN RAISE EXCEPTION 'no_next_status'; END IF;
    IF v_target.sort_order <> v_next THEN
      RAISE EXCEPTION 'status_out_of_sequence';
    END IF;
  END IF;

  INSERT INTO public.tracking_history (
    order_id, order_number, status_id, public_note,
    is_correction, changed_by, created_at
  )
  VALUES (
    v_order.id, v_order.order_number, v_target.id, v_note,
    coalesce(p_is_correction, false), auth.uid(), clock_timestamp()
  );

  -- Keep the legacy order status in sync with the final tracking milestone.
  IF v_target.code = 'completed' THEN
    UPDATE public.orders
       SET status = 'delivered'::public.order_status
     WHERE id = v_order.id;
  ELSIF coalesce(p_is_correction, false) AND v_order.status = 'delivered' THEN
    -- If a completed milestone is corrected backwards, remove it from delivered totals.
    UPDATE public.orders
       SET status = CASE v_target.code
         WHEN 'accepted' THEN 'confirmed'::public.order_status
         WHEN 'packed' THEN 'confirmed'::public.order_status
         WHEN 'to_china_warehouse' THEN 'ordered_from_china'::public.order_status
         WHEN 'at_china_warehouse' THEN 'ordered_from_china'::public.order_status
         WHEN 'departed' THEN 'in_transit'::public.order_status
         WHEN 'border_crossed' THEN 'in_transit'::public.order_status
         WHEN 'in_isfara' THEN 'arrived'::public.order_status
         WHEN 'ready_for_delivery' THEN 'arrived'::public.order_status
         ELSE status
       END
     WHERE id = v_order.id;
  END IF;

  RETURN jsonb_build_object(
    'order_number', v_order.order_number,
    'status_code', v_target.code,
    'is_correction', coalesce(p_is_correction, false)
  );
END
$function$;
