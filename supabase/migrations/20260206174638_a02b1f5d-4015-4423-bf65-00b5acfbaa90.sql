-- Create expire_pending_transactions function
CREATE OR REPLACE FUNCTION public.expire_pending_transactions()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_expired_count INT := 0;
    v_transaction RECORD;
BEGIN
    -- Find and expire all pending transactions that have passed their expiry time
    FOR v_transaction IN 
        SELECT t.id, t.ticket_category_id, t.quantity
        FROM transactions t
        WHERE t.status = 'pending'
          AND t.expires_at < now()
        FOR UPDATE
    LOOP
        -- Update transaction status
        UPDATE transactions
        SET status = 'expired', updated_at = now()
        WHERE id = v_transaction.id;
        
        -- Return the sold count to the category
        UPDATE ticket_categories
        SET sold = sold - v_transaction.quantity
        WHERE id = v_transaction.ticket_category_id;
        
        v_expired_count := v_expired_count + 1;
    END LOOP;
    
    RETURN v_expired_count;
END;
$$;