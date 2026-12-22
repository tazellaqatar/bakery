export const metadata = {
  title: "Privacy policy · Gotta Love Dough",
  description: "How Gotta Love Dough uses your details for orders, delivery and notifications.",
};

export default function PrivacyPage() {
  return (
    <section className="bg-cream px-5 py-14 text-ink sm:px-8">
      <div className="mx-auto max-w-2xl">
        <p className="micro text-raspberry-ink">Gotta Love Dough</p>
        <h1 className="display mt-3 text-4xl leading-none tracking-[-0.03em] sm:text-5xl">
          Privacy policy
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-ink-soft">
          Last updated: 22 December 2026. This policy covers the Gotta Love Dough app and website.
        </p>

        <section className="mt-10 space-y-8 text-sm leading-relaxed text-ink/80">
          <div>
            <h2 className="display text-xl text-ink">What we collect</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>Your name, email and phone number when you create an account.</li>
              <li>Your delivery address and the map pin you drop for delivery.</li>
              <li>Your orders, box contents, payment method and order status.</li>
              <li>Your device&apos;s push-notification token, so we can tell you about your order.</li>
              <li>Points you earn or redeem on your Cult Card.</li>
            </ul>
          </div>

          <div>
            <h2 className="display text-xl text-ink">How we use it</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>To bake, pack, deliver or hand over your order and to contact you about it.</li>
              <li>To send order updates (received, baking, ready, out for delivery, delivered) and, if you allow notifications, occasional offers.</li>
              <li>To keep your account, address, order history and reward points in one place.</li>
            </ul>
          </div>

          <div>
            <h2 className="display text-xl text-ink">Who we share it with</h2>
            <p className="mt-3">
              We do not sell your data. We share only what is needed to run your order:
            </p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>Our delivery partner (Shipday) receives the customer name, phone, address and order details for deliveries.</li>
              <li>Our payment provider (MyFatoorah) handles online card payments; we never see your card details.</li>
              <li>Our hosting and database providers (Vercel and Supabase) store the app and your account data.</li>
              <li>Expo&apos;s push service delivers notifications to your device.</li>
            </ul>
          </div>

          <div>
            <h2 className="display text-xl text-ink">Keeping your data</h2>
            <p className="mt-3">
              Account and order details are kept while your account is active and as long as needed
              for accounting and legal records. Push tokens are removed when you sign out or when
              the device is no longer reachable.
            </p>
          </div>

          <div>
            <h2 className="display text-xl text-ink">Your choices</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>You can turn notifications off at any time in your phone settings.</li>
              <li>You can ask us to correct or delete your account details.</li>
            </ul>
          </div>

          <div>
            <h2 className="display text-xl text-ink">Contact</h2>
            <p className="mt-3">
              Questions about your data? Email{" "}
              <a href="mailto:hello@gottalovedough.qa" className="font-semibold text-raspberry-ink underline">
                hello@gottalovedough.qa
              </a>{" "}
              or message us on Instagram.
            </p>
          </div>
        </section>
      </div>
    </section>
  );
}
