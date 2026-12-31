# Database changes

This file lists the SQL changes that must be run on the Supabase database.

The SQL files are kept in [`supabase/migrations/`](../supabase/migrations/).
Run each new file once, in order, in the Supabase dashboard:
**SQL Editor** -> open the file -> **Run**.
If you use the Supabase CLI, `supabase db push` applies the same files.

## 1. `delivery_radius_km` column on `store_settings`

**File:** [`supabase/migrations/20261227000000_add_delivery_radius_km.sql`](../supabase/migrations/20261227000000_add_delivery_radius_km.sql)

```sql
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS delivery_radius_km double precision NOT NULL DEFAULT 0;
```

**Why:** this column stores the delivery distance border (in km from the shop).
`0` means no border. The kitchen sets it in **Settings -> Maximum delivery
distance (km)**. The server blocks customer delivery orders whose map pin is
outside the border. The web and mobile checkout also check the pin before the
order is sent.

**Before you run it:**

- The web app still reads the other `store_settings` values. The read skips
  the missing column and treats the border as `0` (no limit).
- Saving other settings still works.
- Saving a non-zero delivery distance fails with an error that names this
  migration file.

**After you run it:**

- Set the border in the kitchen settings and save.
- Check the value with:

  ```sql
  SELECT delivery_radius_km FROM public.store_settings WHERE id = 1;
  ```

## 2. `available` column on `formats`

**File:** [`supabase/migrations/20261231000000_add_format_available.sql`](../supabase/migrations/20261231000000_add_format_available.sql)

```sql
ALTER TABLE public.formats
  ADD COLUMN IF NOT EXISTS available boolean NOT NULL DEFAULT true;
```

**Why:** this column stores whether each product category is shown.
`false` hides that category (puddings, cookies or cinnamon rolls) from the
website and app, and checkout rejects it. The kitchen controls it in
**Menu & prices -> Product categories**.

**Before you run it:**

- The shop treats every category as shown.
- Hiding a category from the admin fails with an error that names this
  migration file.

**After you run it:**

- Flip a category switch in the admin and save.
- Check the values with:

  ```sql
  SELECT id, available FROM public.formats ORDER BY sort_order;
  ```

## 3. Production partner accounting

**File:** [`supabase/migrations/20261231000001_add_partner_accounting.sql`](../supabase/migrations/20261231000001_add_partner_accounting.sql)

**Why:** adds the partner passcode, pay rates per category, the partner shop
details, production figures on each order, and the `partner_payouts` table.

**Before you run it:**

- The partner passcode cannot be set and partner accounting fails with an
  error that names this migration file.

**After you run it:**

- Set the rates, partner shop and partner passcode under
  **Accounting -> Production partner**.

## 4. New-order sound alert

No database change is needed. The sound on/off switch and volume level are
stored in the browser (`localStorage`), not in Supabase.
