import { BAKERY } from "@bakery/shared";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-cocoa text-cream">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <p className="font-display text-2xl font-semibold">🥐 {BAKERY.name}</p>
          <p className="mt-2 text-sm text-cream/70">{BAKERY.tagline}</p>
          <p className="mt-4 text-sm text-cream/70">{BAKERY.instagram}</p>
        </div>

        <div className="text-sm">
          <p className="mb-3 font-semibold uppercase tracking-wider text-cream/50">Hours</p>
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
          <p className="mb-3 font-semibold uppercase tracking-wider text-cream/50">Visit</p>
          <p className="text-cream/80">{BAKERY.address}</p>
          <p className="mt-2 text-cream/80">{BAKERY.phone}</p>
          <p className="mt-2 text-cream/80">{BAKERY.email}</p>
        </div>
      </div>
      <div className="border-t border-cream/10 py-4 text-center text-xs text-cream/50">
        © {BAKERY.name} Baked with butter.
      </div>
    </footer>
  );
}
