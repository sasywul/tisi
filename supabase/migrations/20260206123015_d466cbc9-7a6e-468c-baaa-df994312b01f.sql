-- Update expire function to also DELETE expired transactions (and their related data)
-- after expiring them, to keep the database clean
CREATE OR REPLACE FUNCTION public.expire_pending_transactions()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_count INTEGER := 0;
  v_txn RECORD;
BEGIN
  FOR v_txn IN 
    SELECT * FROM public.transactions 
    WHERE status = 'pending' AND expires_at < now()
    FOR UPDATE
  LOOP
    -- First expire the transaction
    UPDATE public.transactions SET status = 'expired', updated_at = now() WHERE id = v_txn.id;
    UPDATE public.ticket_categories SET sold = sold - v_txn.quantity WHERE id = v_txn.ticket_category_id;
    v_count := v_count + 1;
  END LOOP;

  -- Now delete all expired transactions (including previously expired ones)
  -- Delete audit_logs referencing these transactions first
  DELETE FROM public.audit_logs 
  WHERE record_id IN (SELECT id FROM public.transactions WHERE status = 'expired');
  
  -- Delete the expired transactions themselves
  DELETE FROM public.transactions WHERE status = 'expired';
  
  RETURN v_count;
END;
$function$;
