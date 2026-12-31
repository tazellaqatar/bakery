-- Map pin for customer pickup at the production partner's shop.
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS partner_shop_lat double precision,
  ADD COLUMN IF NOT EXISTS partner_shop_lng double precision;
