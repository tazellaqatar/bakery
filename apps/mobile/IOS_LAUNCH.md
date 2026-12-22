# iOS launch checklist

Everything in the code is ready; the steps below need your Apple and Expo accounts.

## Already done in the repo

- iOS bundle id `com.gottalovedough.app`, version `1.0.0`, build number `1` (`app.json`).
- Icon (Icon Composer `.icon`), splash screen, location permission text.
- `expo-notifications` plugin and push registration (`src/lib/push.ts`).
- EAS build/submit profiles (`eas.json`) with `EXPO_PUBLIC_WEB_URL` pointing at production.
- Privacy policy page: https://gotta-love-dough.vercel.app/privacy

## What you need

1. **Apple Developer Program** membership ($99/year) - required for App Store + push.
2. A free **Expo account** (expo.dev).
3. **App Store Connect** access with the app record created.

## Steps

1. Log in to Expo:
   ```
   npx eas-cli@latest login
   ```
2. Link the project (creates the EAS project and writes `extra.eas.projectId` -
   **push notifications need this id**):
   ```
   cd apps/mobile
   npx eas-cli@latest init
   ```
3. First production build (EAS asks to sign in to Apple and can create the
   certificate + provisioning profile for you; say yes to push notifications
   so it makes an APNs key):
   ```
   npx eas-cli@latest build --platform ios --profile production
   ```
4. Create the app in App Store Connect (bundle id `com.gottalovedough.app`),
   then submit the build:
   ```
   npx eas-cli@latest submit --platform ios --profile production
   ```
5. In App Store Connect fill in: description, keywords, screenshots,
   **privacy policy URL** (`https://gotta-love-dough.vercel.app/privacy`),
   privacy nutrition labels, age rating, and the review notes below.
6. Test through TestFlight, then submit for review.

## App Review notes (important)

Signing in needs a WhatsApp code sent by the kitchen, which a reviewer cannot
receive. Before submitting, set these in Vercel (Project → Settings → Environment
Variables) and paste the same values in App Review Information:

```
PHONE_OTP_REVIEW_PHONE = +974 5555 0184
PHONE_OTP_REVIEW_CODE  = <a code you choose, e.g. 246813>
```

With those set, the reviewer can sign in with that phone number and code. Remove
them after the app is approved.

## Push notifications

- Push only works in a real build (EAS build or `npx expo run:ios`), not reliably
  in Expo Go.
- Tokens are registered by `POST /api/push/register` as soon as a customer signs in.
- The kitchen sends push from **Admin → Notifications**, and order events push
  automatically (received, baking, ready, out for delivery, delivered).
- APNs credentials live in EAS (`eas credentials` to inspect them later).
