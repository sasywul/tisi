-- Enable realtime for tickets_issued so users see check-in updates instantly
ALTER PUBLICATION supabase_realtime ADD TABLE public.tickets_issued;