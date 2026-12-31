-- Production partner access, shop details and pay rates.
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS partner_passcode text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS partner_rate_pudding_cents integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS partner_rate_cookie_cents integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS partner_rate_cinnamon_roll_cents integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS partner_shop_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS partner_shop_address text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS partner_shop_phone text NOT NULL DEFAULT '';

-- Frozen production figures on an order, saved when it is handed over.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS production_counted_at timestamptz,
  ADD COLUMN IF NOT EXISTS production_pieces integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS production_earnings_cents integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS production_cash_cents integer NOT NULL DEFAULT 0;

-- Money paid out to the production partner.
CREATE TABLE IF NOT EXISTS public.partner_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  paid_at date NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
