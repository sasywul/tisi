-- Create reserve_tickets function
CREATE OR REPLACE FUNCTION public.reserve_tickets(
    p_user_id UUID,
    p_ticket_category_id UUID,
    p_quantity INTEGER
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_category RECORD;
    v_transaction_id UUID;
    v_total_price NUMERIC;
BEGIN
    -- Get ticket category and check availability
    SELECT * INTO v_category FROM ticket_categories WHERE id = p_ticket_category_id FOR UPDATE;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Ticket category not found';
    END IF;
    
    IF v_category.quota - v_category.sold < p_quantity THEN
        RAISE EXCEPTION 'Not enough tickets available';
    END IF;
    
    -- Calculate total price
    v_total_price := v_category.price * p_quantity;
    
    -- Create transaction
    INSERT INTO transactions (user_id, ticket_category_id, quantity, total_price, status, expires_at)
    VALUES (p_user_id, p_ticket_category_id, p_quantity, v_total_price, 'pending', now() + interval '30 minutes')
    RETURNING id INTO v_transaction_id;
    
    -- Update sold count
    UPDATE ticket_categories
    SET sold = sold + p_quantity
    WHERE id = p_ticket_category_id;
    
    RETURN v_transaction_id;
END;
$$;