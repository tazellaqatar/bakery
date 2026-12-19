# Crumb & Dough — full site breakdown (rebuild spec)

**Source:** Instagram Reel screen-recording by **@sitekeep.studio** — *"EPISODE 3 · Built for @crumbandough — A Melbourne cookie shop who takes every order through DMs."*
**Site shown:** `crumbandough.com.au` (Melbourne cookie shop, concept/spec build by sitekeep.studio)
**Evidence base:** 97 frames @1 fps (1260×2736) + full whisper transcription of the narration + pixel-sampled colours.

Pages seen in the video: **`/` (home)**, **`/shop` (build your box)**, **`/kitchen` (live kitchen board)**, plus a 3-step checkout overlay/flow.

---

## 1. Narration script (audio) — corrected

The ASR output had systematic errors; corrected against the burned-in Reel captions and the on-screen UI.

| Time | Spoken (corrected) |
|---|---|
| 0:00–0:02 | "I built a whole website for a cookie shop in Melbourne." |
| 0:03–0:05 | "…and they didn't even ask me to." |
| 0:06–0:10 | "This is episode 3, **Crumb and Dough** — where even the loading screen takes a bite." |
| 0:10–0:14 | "Right now, they take every single order through Instagram DMs." |
| 0:14–0:17 | "So I made them a site where people can build a box themselves." |
| 0:17–0:24 | "Their actual **deals** sit right at the top: six for 35 every day, or 4 for 30… 4 for 24 on Mondays and Tuesdays, as you **scroll**." |
| 0:24–0:29 | "The site walks you through how it works, from **picking your cookies** to getting a box at your door." |
| 0:29–0:32 | "Each of their seven flavours gets its own spotlight as you scroll through." |
| 0:32–0:37 | "See one you want? One click drops it straight into your box." |
| 0:38–0:47 | "Down at the bottom you've got their Instagram, contact info, and the only question that really matters — **hungry yet?** Every time you switch page, a cookie box folds shut and opens back up." |
| 0:50–0:56 | "Pick a size, tap a flavour, and watch it fly right into its slot. On a laptop your box sits on the side." |
| 0:56–0:58 | "On a phone it follows you down the page." |
| 0:59–1:08 | "Checking out takes three quick steps. Choose pick up or delivery, pick a day and grab a time. Pop in your name, plus your Instagram handle or phone number." |
| 1:08–1:11 | "No accounts, no hassle. One tap sends it straight to the kitchen." |
| 1:11–1:16 | "But on their end, that order lands straight onto a **live kitchen board**. It goes from new → baking → ready." |
| 1:16–1:19 | "One tap moves each box along until it's handed over." |
| 1:19–1:25 | "It even totals up how many of each flavour they need to bake — whether they're on a laptop or a phone in the kitchen." |
| 1:25–1:31 | "Actually, the whole site feels just as smooth on a phone." |
| 1:31–1:34 | "If you run a small business, this is what your website could actually feel like." |
| 1:34–1:37 | "Crumb and Dough — let me know what you think, and drop a business below." |

**Narration → build requirements extracted from the audio:**
1. Replaces DM-only ordering; customers **build a box themselves**.
2. Real deals surfaced **at the very top** of the page.
3. A 4-step "how it works" walkthrough (pick → order lands in kitchen → baked that day → handed over).
4. **7 flavours, each with its own scroll spotlight.**
5. One-click "Add to a box" from the flavour spotlight.
6. Footer = Instagram + contact + the "hungry yet?" question.
7. **Page transition = a cookie box folding shut, then opening.**
8. Box panel: side panel on desktop, follows you down the page on phone.
9. Checkout = 3 steps, no accounts, no card payment (payment stays in DMs).
10. Orders land on a **live kitchen board** (new → baking → ready → handed over), with per-flavour bake totals.
11. Works on laptop and phone.

**Uncertain audio bits:** ASR heard *"Their actual deal is $100,000"* — almost certainly *"their actual deals sit right at the top"*. Narration also says *"4 for 30"* while the site UI only ever shows **6 for A$35** and **4 for A$24 (Mon & Tue)** — treat "4 for 30" as loose speech, build what the UI shows.

**Burned-in Reel captions (for reference only, not site UI):** `EPISODE 3 / Crumb and Dough • Melbourne`, `THEIR REAL DEALS / straight from their posts`, `SIX FOR THIRTY-FIVE`, `HOW IT WORKS / told by the scroll`, `FROM PICKING YOUR COOKIES`, `7 FLAVOURS / one scroll each`, `INSTAGRAM + CONTACT / all on one page`, `PAGE TRANSITION / a box folds shut`, `KITCHEN BOARD / demo orders`.

---

## 2. Design system

### 2.1 Colour tokens (pixel-sampled from frames)

| Token | Hex | Where used |
|---|---|---|
| `--pink` (primary bg) | **`#EEB7D6`** | loading screen, hero, `/shop` hero, nav pills, flavour backgrounds (sampled consistently across 5 frames) |
| `--cream` | **`#FDF8F5`** (variants `#FCF7F3`, `#FBF4F2`) | SHOP section, `/kitchen` main area, card surfaces |
| `--brown` (dark sections) | **`#442721`** | footer, deal card, box-builder card, kitchen sidebar, "hungry yet?" band |
| `--brown-ink` (text) | **`#3D231D`** (deep range `#2D1C17`–`#472825`) | all headings/body on pink & cream |
| `--accent` (raspberry/pink) | **`#EC81BB`** (headline core, sampled from "HUNGRY"); small caps labels read deeper ≈ `#A2436C` | "SHOP" label, "HUNGRY", prices, highlights |
| `--green` (kitchen action) | ≈`#2F9E44` *(visual estimate — sample from `f_075` "Hand over" pill)* | "Hand over →" button |
| Reel chrome dark | `#241912` | **NOT part of the site** (Instagram's own overlay) |

**Per-flavour / per-card background tints** (sampled, left→right through the scroll):
`#F5E0B5` (butter), `#E6C7A7` (tan), `#E7B1AE` (dusty rose), `#E8A0B5` (red velvet pink), `#E7BA99` (peach), `#F0DECC` / `#ECCEB3` (cream), `#E7B693` (apricot), `#DABAAD` (mauve), `#D2BBC1` (grey-lilac).
Rule: **each flavour swaps the whole section background** to its own pastel tint.

### 2.2 Typography

- **Display / headings:** tight, heavy grotesque, very tight tracking, near-1.0 leading (looks like Inter Tight Bold / PP Neue Montreal Bold / Helvetica Now Display Bold). Used for "Build your box", "Chunky, gooey, homemade.", "Good morning, kitchen.", flavour names.
- **Wordmark:** chunky rounded lowercase extra-bold — `crumb` **AND** `dough` ("AND" tiny, uppercase, letterspaced). Footer sets it giant, full-bleed, in pink.
- **Micro-labels:** uppercase, bold, letterspaced ~0.12em, small (11–13px) — `FLAVOURS`, `SHOP`, `MEL | AUS`, `Every day`, `Mondays and Tuesdays`.
- **Body:** same grotesque at regular weight, 14–16px, generous line-height.
- **Numerals:** giant (counter `100`, box sizes `4 / 6 / 12`, flavour index `01 /07`, stats) in the heavy display weight.
- The Reel's own caption font (rounded, bubbly) is **not** the site's font.

### 2.3 Shape & components

- **Pills everywhere:** fully-rounded buttons/tags (`Build your box`, `Add to a box`, `Start baking →`, `Your box (0)`, suburb tags, clock pill).
- **Cards:** ~20–24px radius, flat, no borders; contrast comes from background colour (cream card on pink, pink card on cream).
- **Cookie-dot motif:** flavour swatches are small round cookie photos; the logo is a circle with two bite marks.
- **Sections alternate** pink → cream → dark brown for rhythm; the flavour section is a colour-flooded stage.

---

## 3. Page: `/` (homepage), in order

### 3.1 Loading screen (0–100 counter)
- Full-bleed `#EEB7D6`.
- Top bar: left small wordmark `crumb and dough`, right `MEL | AUS`.
- Centre: dark-brown **cookie logo** (circle with 2 bite marks) containing pink `crumb AND dough`.
- Bottom-left: **giant counter** `06 → 83 → 100` in dark brown, heavy numerals, animating up.
- Bottom-right micro-label: `taking a bite`.
- At 100 the screen clears to the site. (Narration: *"even the loading screen takes a bite."*)

### 3.2 Header / nav
Left links: **Shop · Flavours · Story · Channel** — centre **wordmark** — right: **Kitchen** + dark pill **`Your box (n)`** with pink count badge. (Sticky; on `/shop` identical.)

### 3.3 Hero
- Headline (3 lines, huge, `#3D231D` on pink): **"Chunky, gooey, homemade."**
- Sub: **"Stuffed cookies, baked to order in Melbourne."**
- CTA: dark pill **"Build your box"**.
- Cookie photography (stacked/overlapping cut-outs on pink).

### 3.4 Deal card (the "deals at the top" requirement)
- Dark brown band/card: **"Six for A$35, every day."** + magenta pill CTA.
- Right-hand deal list (also on `/shop` hero): small caps **`Every day` → "6 for A$35"**, **`Mondays and Tuesdays` → "4 for A$24"**.
- Under it: dark bar **"Rather DM? Message @crumbandough on Instagram"** (link).

### 3.5 SHOP (3 box sizes)
Centred raspberry label **`SHOP`**, then 3 products, each = giant numeral + styled product photo + name + price line:

| Numeral (colour) | Name | Price line |
|---|---|---|
| `4` (pink) | **The little box** | 4 cookies for **A$24** |
| `6` (tan/gold) | **The everyday box** | 6 cookies for **A$35** |
| `12` (dark brown) | **The party box** | 12 cookies for **A$66** |

Prices are emphasised in the raspberry accent. Props in photos: meringue + red velvet cookie (4), Biscoff stack + caramel (6), chocolate bars + double chocolate cookie (12).

### 3.6 HOW IT WORKS (4 cards, horizontal track)
Centred label **`HOW IT WORKS`**. Cards are a horizontal scrolling/draggable track, numbered `01`–`04`, each a pastel card (butter / cream / pink) with: number top-left, illustration/photo, bold title, 2-line body, final card has pill CTA **"Build a box →"**.

Card copy (motion-blurred in frame — reconstruct sensibly):
1. **01** – pick your box & tap flavours in.
2. **02** – "…straight from the kitchen…art!" → *your order lands on the kitchen board.*
3. **03** – **"Baked on the day you pick"** — *"Then we bake it fresh on the day you've chosen…"*
4. **04** – **"Packed by hand…"** → *boxed, and ready for pick up or delivery.* + CTA.

### 3.7 FLAVOURS (scroll spotlight, 7 flavours)
Centred micro-label `FLAVOURS`. One full-viewport panel per flavour; **background colour cross-fades** to that flavour's tint as you scroll. Layout:

- Left: **flavour name**, huge display (e.g. `Red` / `velvet` on two lines).
- Bottom-left: index **`02 /07`** (big number + small `/07`).
- Centre-right: **giant cookie photo**, shadowless, on the tint.
- Right column: **tagline** (bold, small) → **description** (2 lines) → **allergen tags** (`Wheat` `Milk` `Egg` `Soy`) → dark pill **"Add to a box"**.
- Right edge: **7-dot vertical progress indicator**, active dot enlarged.

The 7 flavours (in order) with sample copy:
1. **Classic chocolate** — "the original" — chunky chocolate-chunk stuffed cookie.
2. **Red velvet** — *"the tangy one"* — "Soft red velvet with a creamy, tangy cheesecake centre." (bg `#E8A0B5`)
3. **Biscoff** — biscuit/caramel stuffed.
4. **White KitKat** — white chocolate + KitKat.
5. **Reese's** — peanut butter cups.
6. **Oreo** — cookies & cream.
7. **Toasted marshmallow** — marshmallow-stuffed.

*(Exact per-flavour taglines/descriptions beyond Red velvet are motion-blurred in the recording — copy them from the shop's own Instagram, which is what the original build did.)*

### 3.8 INSTAGRAM
Label **`INSTAGRAM`**, grid of post tiles (3-up, 2–3 rows) linking to `@crumbandough`.

### 3.9 CONTACT
Label **`CONTACT`**, contact details (email / phone / suburb / hours), raspberry pill CTA (message on Instagram).

### 3.10 "Hungry yet?" band
Dark brown full-width band. Giant **"HUNGRY YET?"** — `HUNGRY` in raspberry `#EC81BB`, `YET?` in muted grey-cream — plus a **"Build your box"** pill.

### 3.11 Footer (dark brown `#442721`)
- Link row: **Instagram · TikTok · Build a box · Kitchen board**
- Right column: **"crumb and dough, Melbourne, Australia. Chunky, gooey cookies, delivery and pick up available."**
- Fine print: **"A concept site built from the shop's public Instagram. Prices and ordering … no payment is taken. Not affiliated with or endorsed by Crumb and Dough."**
- Giant full-bleed wordmark **`crumb & dough`** in pink `#EEB7D6`.

---

## 4. Page: `/shop` — build your box

1. **Hero (pink):** huge **"Build your box"** + sub *"Pick a size, then tap the flavours in. Mix and match, or six of the same. We bake it for the day you choose."* — right side: two overlapping cookie photos + the deal list (`Every day 6 for A$35`, `Mondays and Tuesdays 4 for A$24`).
2. **Left dark card (`#442721`, rounded):** label **"Choose your box"** → three size toggles **`4 A$24` / `6 A$35` (selected = pink pill) / `12 A$66`** → **"Fill it"** + counter **"0 of 6"** → row of **6 empty numbered slots** (the box).
3. **Right: flavour grid** — tiles = cookie photo on its tint background + name; **tap = fly-into-slot animation**, slot fills, counter increments, `Your box (n)` badge updates.
4. Box panel behaviour: **desktop → fixed side panel; mobile → sticky panel that follows you down the page.** Empty slots show `1…6`; filled slots show the cookie thumbnail.
5. Tapping `Your box (n)` opens **checkout**.

---

## 5. Checkout (3 steps → confirmation)

| Step | Content |
|---|---|
| **1** | **Pick up / Delivery** toggle → **day** picker → **time window** picker (e.g. `today, 12pm – 2pm`) |
| **2** | **"Who is it for?"** → **name** → **Instagram handle *or* phone number** → optional **note** (e.g. "One red velvet is a gift. Could it be wrapped on its own?") |
| **3** | **Review** order (items, price, slot) → pill **"Send to the kitchen"** |

- Confirmation screen: **"Sent to the kitchen"** + order code **`CD-1488`** format (`CD-` + 4 digits).
- **No accounts, no card fields** — payment stays in Instagram DMs (fine print says no payment is taken).

---

## 6. Page: `/kitchen` — live kitchen board

**Sidebar (dark brown `#442721`):**
- Wordmark `crumb AND dough` + status **"Open"**
- Nav: **Board** (active pink pill, badge = open count `5`) · **Bake list** · **Run sheet**
- Bottom: **"Taking orders"** toggle · pink **"+ Simulate an order"** button · fine print *"a real test order …d to the site"*

**Main (cream):**
- Row: date `Saturday 7 November` · **"Good morning, kitchen."** (big) · clock pill `10:01 am`
- **Stat cards:** `Open orders 5` · `Cookies to bake 27` · `Handed over 0` · `Taken today A$211` (pink card)
- **Three columns:** **New** `2` *"Just landed"* · **Baking** `2` *"In the oven"* · **Ready** `1` *"Boxed and sealed"*

**Order card:** name (`Ruby`), code `CD-1488`, "Just in"/age stamp (`39 min ago`), row of **cookie-dot thumbnails** (one per cookie in the box, colour-coded by flavour), tags — `Pick up` (butter pill) / suburb (`Brunswick`, `Footscray` pink pill) / window (`tomorrow, 12pm – 2pm`), optional **note** in a light box, price (`A$35`), and action pill:
- New → **"Start baking →"** (dark)
- Baking → **"Mark ready →"** (dark)
- Ready → **"Hand over →"** (**green**)

**Bake list** view = the per-flavour totals the narration mentions ("how many of each flavour they need to bake"). **Run sheet** = chronological list. `+ Simulate an order` injects a demo order card into **New**.

---

## 7. Motion & interaction inventory (must-have for "exactly like this")

1. **Loading counter** 0→100 with bite-mark logo; label "taking a bite"; wipes to reveal hero.
2. **Page transition:** on every route change a **cookie box folds shut** then **opens back up** (the signature transition).
3. **Scroll-driven flavour spotlight:** section background colour cross-fades per flavour; name/index/photo swap; 7-dot progress rail on the right.
4. **Add-to-box flight:** tapping a flavour (grid tile or "Add to box") **flies the cookie into the next empty slot**; slot fills, `0 of 6` counter and header badge increment.
5. **Box panel persistence:** fixed side panel on desktop, sticky/following panel on mobile.
6. **Horizontal card track** for How-it-works (drag/scroll).
7. **Kitchen board card movement** between New → Baking → Ready with tap-to-advance; stats recompute; simulate-a-order drops a card in.
8. **Smooth scrolling throughout** — narration explicitly praises phone smoothness; use CSS `scroll-behavior`, rAF-driven parallax-lite, and respect `prefers-reduced-motion`.
9. Hover/press micro-states on pills and cards (scale/colour shift).

---

## 8. Responsive rules

- **Desktop (≥1024):** box builder = 2-column (dark box card left, flavour grid right) + right-hand box side panel; kitchen = sidebar + 3 columns.
- **Mobile:** single column; box panel becomes a **sticky element that follows the scroll**; flavour spotlight still full-viewport; kitchen stacks to one column with the same tap-to-advance cards; nav collapses (wordmark + `Your box` pill).
- The Reel demo is a phone-width browser mock (1260px-wide capture of a ~390px viewport) — design mobile-first, then scale up.

---

## 9. Data model (for the rebuild)

```
Flavour { id, name, tagline, description, allergens[], tint, image }
Box     { size: 4|6|12, price: 24|35|66, slots: Flavour[] }
Order   { code: "CD-####", type: pickup|delivery, day, window,
          name, contact: igHandle|phone, note, items, total, status }
Status  = new | baking | ready | handed_over
```
Pricing: `4 → A$24`, `6 → A$35`, `12 → A$66`; promo `4 for A$24` Mon/Tue only (surfaced as deal copy, not enforced in the demo).

---

## 10. Open items / how to verify

- Exact per-flavour taglines & descriptions (except **Red velvet**) are motion-blurred — pull from `@crumbandough`'s posts (the original build did exactly that).
- Exact fonts: identify by eye against the frames (grotesque = Inter Tight / PP Neue Montreal class; wordmark = rounded extra-bold, Poppins/Sofia Pro class).
- Green "Hand over" colour and a few tag tints are visual estimates — eyedrop from `f_075` / `f_050`.
- Footer fine print is small/blurry — the legible parts are transcribed in §3.11.

**Frame reference:** all analysis files live in `C:\Users\User\AppData\Local\Temp\opencode\` — `vidframes\f_001..097.jpg` (source frames), `site\s_01..13.png` (labelled website-region sheets), `caps\c_01..10.png` (labelled caption sheets), `transcript.srt` (full ASR).
