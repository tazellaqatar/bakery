"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { PUDDINGS } from "@bakery/shared";
import { useSessionStore } from "@/lib/store";
import { useHydrated } from "@/lib/use-hydrated";

/** Greeting + centered search, shown above the home hero. */
export function HomeGreeting() {
  const hydrated = useHydrated();
  const customer = useSessionStore((state) => state.customer);
  const router = useRouter();
  const [query, setQuery] = useState("");

  const firstName = hydrated ? customer?.name?.trim().split(/\s+/)[0] : undefined;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return PUDDINGS.filter((flavour) =>
      [flavour.name, flavour.tagline, flavour.description].join(" ").toLowerCase().includes(q)
    ).slice(0, 4);
  }, [query]);

  const submit = () => {
    const q = query.trim();
    router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
  };

  return (
    <section className="bg-cream">
      <div className="wrap flex flex-col items-center pb-2 pt-8 text-center sm:pt-10">
        <p className="display text-[clamp(1.9rem,4.6vw,3.2rem)] leading-[1.02] text-ink">
          {firstName ? (
            <>
              Hi, {firstName}!
              <span className="mt-1 block text-[clamp(1.1rem,2.4vw,1.6rem)] tracking-[-0.01em] text-ink/70">
                Hope you&apos;ve been having a good day.
              </span>
            </>
          ) : (
            <>
              Hi there!
              <span className="mt-1 block text-[clamp(1.1rem,2.4vw,1.6rem)] tracking-[-0.01em] text-ink/70">
                Hope you&apos;ve been having a good day.
              </span>
            </>
          )}</p>

        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          className="relative mt-6 w-full max-w-xl"
        >
          <label htmlFor="home-search" className="sr-only">
            Search flavours and boxes
          </label>
          <input
            id="home-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search flavours, boxes..."
            className="field w-full text-center"
            autoComplete="off"
          />
          {matches.length > 0 ? (
            <div className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-[20px] border border-line bg-white text-left shadow-[0_18px_40px_rgba(61,35,29,0.14)]">
              {matches.map((flavour) => (
                <Link
                  key={flavour.id}
                  href="/shop"
                  onClick={() => setQuery("")}
                  className="block border-b border-line px-4 py-3 transition-colors last:border-0 hover:bg-pink/30"
                >
                  <span className="text-sm font-bold text-ink">{flavour.name}</span>
                  <span className="mt-0.5 block text-xs text-ink-soft">{flavour.tagline}</span>
                </Link>
              ))}
            </div>
          ) : null}
        </form>
      </div>
    </section>
  );
}
