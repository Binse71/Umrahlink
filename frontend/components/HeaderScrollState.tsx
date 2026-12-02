"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const HEADER_COMPACT_CLASS = "header-condensed";
const COMPACT_SCROLL_THRESHOLD = 72;
const COMPACT_MIN_WIDTH = 960;

export default function HeaderScrollState() {
  const pathname = usePathname();

  useEffect(() => {
    let rafId: number | null = null;

    const syncHeaderState = () => {
      const shouldCondense = window.innerWidth >= COMPACT_MIN_WIDTH && window.scrollY > COMPACT_SCROLL_THRESHOLD;
      document.body.classList.toggle(HEADER_COMPACT_CLASS, shouldCondense);
    };

    const onViewportChange = () => {
      if (rafId !== null) {
        return;
      }
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncHeaderState();
      });
    };

    syncHeaderState();
    window.addEventListener("scroll", onViewportChange, { passive: true });
    window.addEventListener("resize", onViewportChange);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener("scroll", onViewportChange);
      window.removeEventListener("resize", onViewportChange);
      document.body.classList.remove(HEADER_COMPACT_CLASS);
    };
  }, [pathname]);

  return null;
}
