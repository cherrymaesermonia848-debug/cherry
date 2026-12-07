ALTER TABLE public.barangay
  ADD COLUMN IF NOT EXISTS about_fil text,
  ADD COLUMN IF NOT EXISTS history_fil text,
  ADD COLUMN IF NOT EXISTS information_fil text;

ALTER TABLE public.beaches
  ADD COLUMN IF NOT EXISTS about_fil text,
  ADD COLUMN IF NOT EXISTS history_fil text,
  ADD COLUMN IF NOT EXISTS accommodations_and_services_fil text;

ALTER TABLE public.cafe
  ADD COLUMN IF NOT EXISTS about_fil text,
  ADD COLUMN IF NOT EXISTS history_fil text,
  ADD COLUMN IF NOT EXISTS products_and_services_fil text;

ALTER TABLE public.heritage
  ADD COLUMN IF NOT EXISTS about_fil text,
  ADD COLUMN IF NOT EXISTS history_fil text;

ALTER TABLE public.resort
  ADD COLUMN IF NOT EXISTS about_fil text,
  ADD COLUMN IF NOT EXISTS history_fil text,
  ADD COLUMN IF NOT EXISTS accommodations_and_services_fil text;

ALTER TABLE public.touristspot
  ADD COLUMN IF NOT EXISTS about_fil text,
  ADD COLUMN IF NOT EXISTS history_fil text;

ALTER TABLE public.event
  ADD COLUMN IF NOT EXISTS description_fil text;

ALTER TABLE public.news
  ADD COLUMN IF NOT EXISTS description_fil text;

ALTER TABLE public.festival
  ADD COLUMN IF NOT EXISTS short_description_fil text,
  ADD COLUMN IF NOT EXISTS details_fil text;
