-- Buat tabel sponsors
CREATE TABLE public.sponsors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  logo_url TEXT NOT NULL,
  website_url TEXT,
  tier TEXT NOT NULL DEFAULT 'bronze' CHECK (tier IN ('platinum', 'gold', 'silver', 'bronze')),
  order_index INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.sponsors ENABLE ROW LEVEL SECURITY;

-- Public dapat melihat sponsor aktif
CREATE POLICY "Sponsors are viewable by everyone"
  ON public.sponsors FOR SELECT
  USING (is_active = true);

-- Admin dapat insert sponsors
CREATE POLICY "Admins can insert sponsors"
  ON public.sponsors FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Admin dapat update sponsors
CREATE POLICY "Admins can update sponsors"
  ON public.sponsors FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin dapat delete sponsors
CREATE POLICY "Admins can delete sponsors"
  ON public.sponsors FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Trigger untuk update timestamp
CREATE TRIGGER update_sponsors_updated_at
  BEFORE UPDATE ON public.sponsors
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();