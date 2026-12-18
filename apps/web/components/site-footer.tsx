import { BAKERY } from "@bakery/shared";

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-cocoa text-cream">
      <div className="stripe-band border-b border-cream/10">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6">
          <p className="font-script text-5xl leading-none text-cream">Pudding</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-cream/60">
            The Pudding Cult ✦ Small-batch dessert
          </p>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <p className="font-display text-2xl font-semibold">{BAKERY.name}</p>
          <p className="mt-2 text-sm text-cream/70">{BAKERY.tagline}</p>
          <p className="mt-4 text-sm text-cream/70">{BAKERY.instagram}</p>
        </div>

        <div className="text-sm">
          <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.24em] text-cream/50">
            Hours
          </p>
          <ul className="space-y-1.5">
            {BAKERY.hours.map((entry) => (
              <li key={entry.days} className="flex justify-between gap-4 text-cream/80">
                <span>{entry.days}</span>
                <span>{entry.hours}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="text-sm">
          <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.24em] text-cream/50">
            Visit
          </p>
          <p className="text-cream/80">{BAKERY.address}</p>
          <p className="mt-2 text-cream/80">{BAKERY.phone}</p>
          <p className="mt-2 text-cream/80">{BAKERY.email}</p>
        </div>
      </div>
      <div className="border-t border-cream/10 py-4 text-center text-xs text-cream/50">
        © {BAKERY.name} · Made with butter.
      </div>
    </footer>
  );
}
