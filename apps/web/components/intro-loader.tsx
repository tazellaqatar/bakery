"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/** One-time loading screen: a 0 > 100 counter taking a bite out of the pink. */
export function IntroLoader() {
  const [count, setCount] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [done, setDone] = useState(false);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    let seen = false;
    try {
      seen =
        document.documentElement.classList.contains("intro-skip") ||
        window.sessionStorage.getItem("pc-intro-seen") === "1";
    } catch {
      // ignore storage failures
    }
    if (seen) {
      const id = window.requestAnimationFrame(() => setDone(true));
      return () => window.cancelAnimationFrame(id);
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduced ? 200 : 1500;
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      setCount(Math.round(eased * 100));

      if (t < 1) {
        raf.current = requestAnimationFrame(tick);
      } else {
        try {
          window.sessionStorage.setItem("pc-intro-seen", "1");
        } catch {
          // ignore
        }
        window.setTimeout(() => {
          setLeaving(true);
          window.setTimeout(
            () => {
              document.documentElement.classList.add("intro-skip");
              setDone(true);
            },
            reduced ? 30 : 760
          );
        }, reduced ? 40 : 240);
      }
    };

    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, []);

  if (done) return null;

  return (
    <div
      className={`intro-screen flex flex-col justify-between p-5 sm:p-8 ${
        leaving ? "is-leaving" : ""
      }`}
      aria-hidden="true"
    >
      <div className="flex items-center justify-between">
        <span className="wordmark text-lg lowercase text-ink sm:text-xl">
          gotta love dough
        </span>
        <span className="micro text-ink/60">PDX | USA</span>
      </div>

      <div className="relative flex flex-1 items-center justify-center">
        <div className="absolute h-56 w-56 rounded-full border border-ink/10 sm:h-72 sm:w-72" />
        <div className="absolute h-40 w-40 rounded-full border border-ink/10 sm:h-52 sm:w-52" />
        <Image
          src="/logo.png"
          unoptimized
          alt=""
          width={160}
          height={160}
          priority
          className="intro-stamp relative h-28 w-28 rounded-full shadow-[0_18px_50px_rgba(61,35,29,0.22)] sm:h-36 sm:w-36"
        />
      </div>

      <div className="flex items-end justify-between gap-4">
        <span className="display text-[26vw] leading-[0.78] tabular-nums text-ink sm:text-[18vw]">
          {String(count).padStart(2, "0")}
        </span>
        <span className="micro mb-2 shrink-0 text-ink/60 sm:mb-3">taking a bite</span>
      </div>
    </div>
  );
}
