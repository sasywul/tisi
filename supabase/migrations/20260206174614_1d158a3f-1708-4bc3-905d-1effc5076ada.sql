-- Create process_payment function to handle payment completion
CREATE OR REPLACE FUNCTION public.process_payment(p_transaction_id uuid, p_payment_reference text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_transaction RECORD;
    v_ticket_count INT;
BEGIN
    -- Get transaction
    SELECT * INTO v_transaction FROM transactions 
    WHERE id = p_transaction_id AND status = 'pending'
    FOR UPDATE;
    
    IF NOT FOUND THEN
        RETURN false;
    END IF;
    
    -- Update transaction to paid
    UPDATE transactions
    SET status = 'paid',
        payment_reference = COALESCE(p_payment_reference, payment_reference),
        updated_at = now()
    WHERE id = p_transaction_id;
    
    -- Issue tickets
    FOR v_ticket_count IN 1..v_transaction.quantity LOOP
        INSERT INTO tickets_issued (user_id, transaction_id, ticket_category_id, ticket_code)
        VALUES (
            v_transaction.user_id,
            p_transaction_id,
            v_transaction.ticket_category_id,
            gen_random_uuid()::text
        );
    END LOOP;
    
    -- Log audit
    INSERT INTO audit_logs (user_id, action, table_name, record_id, details)
    VALUES (
        v_transaction.user_id,
        'payment_completed',
        'transactions',
        p_transaction_id::text,
        jsonb_build_object(
            'quantity', v_transaction.quantity,
            'total_price', v_transaction.total_price,
            'payment_reference', p_payment_reference
        )
    );
    
    RETURN true;
END;
$$;