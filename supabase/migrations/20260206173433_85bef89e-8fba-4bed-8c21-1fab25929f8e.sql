-- Update checkin_ticket function to allow both admin and panitia roles
CREATE OR REPLACE FUNCTION public.checkin_ticket(p_ticket_code text, p_admin_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_ticket RECORD;
    v_transaction RECORD;
    v_result JSONB;
BEGIN
    -- Check if admin or panitia
    IF NOT (has_role(p_admin_id, 'admin') OR has_role(p_admin_id, 'panitia')) THEN
        RETURN jsonb_build_object('success', false, 'message', 'Unauthorized');
    END IF;

    -- Find ticket
    SELECT ti.*, tc.name as category_name
    INTO v_ticket
    FROM tickets_issued ti
    JOIN ticket_categories tc ON tc.id = ti.ticket_category_id
    WHERE ti.ticket_code = p_ticket_code;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Ticket not found');
    END IF;

    -- Check transaction status
    SELECT * INTO v_transaction FROM transactions WHERE id = v_ticket.transaction_id;
    IF v_transaction.status != 'paid' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Transaction not paid');
    END IF;

    -- Check if already checked in
    IF v_ticket.is_checked_in THEN
        RETURN jsonb_build_object(
            'success', false, 
            'message', 'Already checked in',
            'checked_in_at', v_ticket.checked_in_at
        );
    END IF;

    -- Perform check-in
    UPDATE tickets_issued
    SET is_checked_in = true, checked_in_at = now()
    WHERE id = v_ticket.id;

    -- Get attendee name
    DECLARE
        v_attendee_name TEXT;
    BEGIN
        SELECT full_name INTO v_attendee_name FROM profiles WHERE user_id = v_ticket.user_id;
        
        RETURN jsonb_build_object(
            'success', true,
            'message', 'Check-in successful',
            'attendee_name', COALESCE(v_attendee_name, 'Unknown'),
            'category', v_ticket.category_name
        );
    END;
END;
$function$;

-- Create a helper function to check if user is panitia
CREATE OR REPLACE FUNCTION public.is_panitia(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = 'panitia'
  )
$$;