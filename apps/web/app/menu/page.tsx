import type { Metadata } from "next";
import { MenuGrid } from "@/components/menu-grid";

export const metadata: Metadata = {
  title: "Menu",
  description: "Small-batch puddings, a new lineup every 10 days.",
};

export default function MenuPage() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="eyebrow">The cult menu</p>
      <h1 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">
        Today&apos;s <span className="font-script text-5xl text-caramel-dark sm:text-6xl">puddings</span>
      </h1>
      <p className="mt-3 max-w-xl text-cocoa-soft">
        A rotating cast of flavors, a fresh lineup every 10 days. When a drop
        ends, those puddings are gone until they cycle back.
      </p>
      <div className="mt-8">
        <MenuGrid />
      </div>
    </section>
  );
}
