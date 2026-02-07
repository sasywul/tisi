-- Add footer fields to events table for admin editing
ALTER TABLE public.events 
ADD COLUMN footer_description text DEFAULT NULL,
ADD COLUMN contact_email text DEFAULT NULL,
ADD COLUMN instagram_url text DEFAULT NULL,
ADD COLUMN twitter_url text DEFAULT NULL;