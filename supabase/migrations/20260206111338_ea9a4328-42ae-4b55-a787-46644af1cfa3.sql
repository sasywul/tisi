
-- 1. Create enum for roles
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

-- 2. Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  full_name TEXT,
  email TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Create user_roles table (separate from profiles for security)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL DEFAULT 'user',
  UNIQUE (user_id, role)
);

-- 4. Create events table
CREATE TABLE public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  event_date TIMESTAMPTZ NOT NULL,
  location TEXT,
  banner_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Create ticket_categories table
CREATE TABLE public.ticket_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  price BIGINT NOT NULL DEFAULT 0,
  quota INTEGER NOT NULL DEFAULT 0,
  sold INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Create transactions table
CREATE TABLE public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  ticket_category_id UUID REFERENCES public.ticket_categories(id) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  total_price BIGINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  payment_url TEXT,
  payment_reference TEXT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Create tickets_issued table
CREATE TABLE public.tickets_issued (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  ticket_category_id UUID REFERENCES public.ticket_categories(id) NOT NULL,
  ticket_code TEXT NOT NULL UNIQUE DEFAULT gen_random_uuid()::text,
  is_checked_in BOOLEAN NOT NULL DEFAULT false,
  checked_in_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Create audit_logs table
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  table_name TEXT,
  record_id UUID,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets_issued ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 10. Create has_role security definer function
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- 11. Create updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- 12. Create auto-profile on signup trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', ''),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', NEW.raw_user_meta_data ->> 'picture', '')
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 13. Apply updated_at triggers
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_events_updated_at BEFORE UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_ticket_categories_updated_at BEFORE UPDATE ON public.ticket_categories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_transactions_updated_at BEFORE UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 14. RLS Policies

-- Profiles: users see own, admins see all
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

-- User roles: no direct access from client
CREATE POLICY "Users can view own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage roles" ON public.user_roles FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Events: public read, admin write
CREATE POLICY "Anyone can view events" ON public.events FOR SELECT USING (true);
CREATE POLICY "Admins can manage events" ON public.events FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Ticket categories: public read, admin write
CREATE POLICY "Anyone can view ticket categories" ON public.ticket_categories FOR SELECT USING (true);
CREATE POLICY "Admins can manage ticket categories" ON public.ticket_categories FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Transactions: users see own, admins see all
CREATE POLICY "Users can view own transactions" ON public.transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create transactions" ON public.transactions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can view all transactions" ON public.transactions FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update transactions" ON public.transactions FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));

-- Tickets issued: users see own, admins see all
CREATE POLICY "Users can view own tickets" ON public.tickets_issued FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all tickets" ON public.tickets_issued FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update tickets" ON public.tickets_issued FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));

-- Audit logs: admin only
CREATE POLICY "Admins can view audit logs" ON public.audit_logs FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "System can insert audit logs" ON public.audit_logs FOR INSERT WITH CHECK (true);

-- 15. Atomic function: reserve tickets (with row locking)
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
  v_total_price BIGINT;
BEGIN
  SELECT * INTO v_category FROM public.ticket_categories WHERE id = p_ticket_category_id FOR UPDATE;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ticket category not found';
  END IF;
  
  IF (v_category.sold + p_quantity) > v_category.quota THEN
    RAISE EXCEPTION 'Not enough tickets available';
  END IF;
  
  v_total_price := v_category.price * p_quantity;
  
  UPDATE public.ticket_categories SET sold = sold + p_quantity WHERE id = p_ticket_category_id;
  
  INSERT INTO public.transactions (user_id, ticket_category_id, quantity, total_price, status, expires_at)
  VALUES (p_user_id, p_ticket_category_id, p_quantity, v_total_price, 'pending', now() + interval '15 minutes')
  RETURNING id INTO v_transaction_id;
  
  RETURN v_transaction_id;
END;
$$;

-- 16. Atomic function: process payment (issue tickets)
CREATE OR REPLACE FUNCTION public.process_payment(
  p_transaction_id UUID,
  p_payment_reference TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_txn RECORD;
  i INTEGER;
BEGIN
  SELECT * INTO v_txn FROM public.transactions WHERE id = p_transaction_id FOR UPDATE;
  
  IF NOT FOUND THEN RETURN false; END IF;
  IF v_txn.status != 'pending' THEN RETURN false; END IF;
  
  UPDATE public.transactions SET status = 'paid', payment_reference = p_payment_reference, updated_at = now()
  WHERE id = p_transaction_id;
  
  FOR i IN 1..v_txn.quantity LOOP
    INSERT INTO public.tickets_issued (transaction_id, user_id, ticket_category_id)
    VALUES (p_transaction_id, v_txn.user_id, v_txn.ticket_category_id);
  END LOOP;
  
  INSERT INTO public.audit_logs (user_id, action, table_name, record_id, details)
  VALUES (v_txn.user_id, 'payment_processed', 'transactions', p_transaction_id, 
    jsonb_build_object('payment_reference', p_payment_reference, 'quantity', v_txn.quantity));
  
  RETURN true;
END;
$$;

-- 17. Atomic function: check-in ticket
CREATE OR REPLACE FUNCTION public.checkin_ticket(p_ticket_code TEXT, p_admin_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket RECORD;
  v_profile RECORD;
  v_category RECORD;
BEGIN
  IF NOT public.has_role(p_admin_id, 'admin') THEN
    RETURN jsonb_build_object('success', false, 'message', 'Unauthorized');
  END IF;
  
  SELECT * INTO v_ticket FROM public.tickets_issued WHERE ticket_code = p_ticket_code FOR UPDATE;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Ticket not found');
  END IF;
  
  -- Check if transaction is paid
  IF NOT EXISTS (SELECT 1 FROM public.transactions WHERE id = v_ticket.transaction_id AND status = 'paid') THEN
    RETURN jsonb_build_object('success', false, 'message', 'Payment not completed');
  END IF;
  
  IF v_ticket.is_checked_in THEN
    RETURN jsonb_build_object('success', false, 'message', 'Already checked in', 'checked_in_at', v_ticket.checked_in_at);
  END IF;
  
  UPDATE public.tickets_issued SET is_checked_in = true, checked_in_at = now() WHERE id = v_ticket.id;
  
  SELECT * INTO v_profile FROM public.profiles WHERE user_id = v_ticket.user_id;
  SELECT * INTO v_category FROM public.ticket_categories WHERE id = v_ticket.ticket_category_id;
  
  INSERT INTO public.audit_logs (user_id, action, table_name, record_id, details)
  VALUES (p_admin_id, 'ticket_checkin', 'tickets_issued', v_ticket.id,
    jsonb_build_object('ticket_code', p_ticket_code, 'attendee', v_profile.full_name));
  
  RETURN jsonb_build_object(
    'success', true, 
    'message', 'Check-in successful',
    'attendee_name', v_profile.full_name,
    'category', v_category.name
  );
END;
$$;

-- 18. Function: expire pending transactions
CREATE OR REPLACE FUNCTION public.expire_pending_transactions()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER := 0;
  v_txn RECORD;
BEGIN
  FOR v_txn IN 
    SELECT * FROM public.transactions 
    WHERE status = 'pending' AND expires_at < now()
    FOR UPDATE
  LOOP
    UPDATE public.transactions SET status = 'expired', updated_at = now() WHERE id = v_txn.id;
    UPDATE public.ticket_categories SET sold = sold - v_txn.quantity WHERE id = v_txn.ticket_category_id;
    v_count := v_count + 1;
  END LOOP;
  
  RETURN v_count;
END;
$$;
