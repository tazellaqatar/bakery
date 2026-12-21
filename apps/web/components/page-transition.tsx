"use client";

import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "idle" | "closing" | "opening";

/**
 * Signature page transition: a box folds shut over the old page, navigates,
 * then folds back open to reveal the new one. Intercepts internal anchor
 * clicks and falls back to a fold-open on back/forward or programmatic nav.
 */
export function PageTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const phaseRef = useRef<Phase>("idle");
  const timers = useRef<number[]>([]);
  const lastPath = useRef(pathname);

  const setPhaseBoth = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  useEffect(() => {
    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timers.current.push(id);
    };

    const reduced = () =>
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const onClick = (event: MouseEvent) => {
      if (reduced()) return;
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const target = event.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      if (anchor.dataset.noTransition !== undefined) return;

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;

      const current = new URL(window.location.href);
      // Same-page hash or query links are left to the browser.
      if (url.pathname === current.pathname) return;
      // Direct file links (images, etc.) are left alone.
      if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return;

      // Block double navigation while a fold is running.
      if (phaseRef.current !== "idle") {
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const href = url.pathname + url.search + url.hash;
      setPhaseBoth("closing");

      later(() => {
        router.push(href);
        later(() => {
          setPhaseBoth("opening");
          later(() => setPhaseBoth("idle"), 620);
        }, 130);
      }, 340);
    };

    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    };
  }, [router, setPhaseBoth]);

  // Fallback for back/forward buttons and programmatic navigation.
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    if (phaseRef.current !== "idle") return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    phaseRef.current = "opening";
    const openId = window.setTimeout(() => setPhase("opening"), 0);
    const id = window.setTimeout(() => {
      phaseRef.current = "idle";
      setPhase("idle");
    }, 620);
    timers.current.push(openId, id);
  }, [pathname]);

  if (phase === "idle") return null;

  return (
    <div className={`box-transition phase-${phase}`} aria-hidden="true">
      <div className="flap flap-top" />
      <div className="flap flap-bottom" />
      <div className="stamp">
        <Image
          src="/logo.png"
          unoptimized
          alt=""
          width={84}
          height={84}
          className="h-[72px] w-[72px] rounded-full shadow-2xl sm:h-[84px] sm:w-[84px]"
        />
        <span className="micro text-pink">packing your box</span>
      </div>
    </div>
  );
}
