-- Step 1: Add 'panitia' to the app_role enum only
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'panitia';