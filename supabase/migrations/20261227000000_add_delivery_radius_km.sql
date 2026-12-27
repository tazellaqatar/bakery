-- Add the delivery distance border (km from the shop).
-- 0 means no limit. Used by the kitchen settings and checkout checks.
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS delivery_radius_km double precision NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.store_settings.delivery_radius_km IS
  'Maximum delivery distance from the shop in km. 0 means no limit.';
