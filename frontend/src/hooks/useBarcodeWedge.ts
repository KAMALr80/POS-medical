"use client";

import { useEffect, useRef } from "react";

/**
 * USB / Bluetooth barcode scanners act as a keyboard ("keyboard wedge"): they type the code very fast
 * and finish with Enter. This hook listens globally and fires onScan when it sees a burst of
 * characters typed faster than a human can (avg < 35ms per key, min 6 chars) ending with Enter.
 * Works even when focus is not in an input, so the cashier can scan at any time.
 */
export function useBarcodeWedge(onScan: (code: string) => void, enabled = true) {
  const buf = useRef<string>("");
  const times = useRef<number[]>([]);
  const cb = useRef(onScan);
  useEffect(() => { cb.current = onScan; }, [onScan]);

  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      const now = performance.now();
      const last = times.current[times.current.length - 1];
      if (last && now - last > 80) { buf.current = ""; times.current = []; }

      if (e.key === "Enter") {
        const code = buf.current;
        const t = times.current;
        const avg = t.length > 1 ? (t[t.length - 1] - t[0]) / (t.length - 1) : Infinity;
        buf.current = ""; times.current = [];
        if (code.length >= 6 && avg < 35) {
          e.preventDefault();
          e.stopPropagation();
          // remove the characters the scanner typed into a focused text field
          const el = document.activeElement as HTMLInputElement | null;
          if (el && "value" in el && typeof el.value === "string" && el.value.endsWith(code)) {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
            setter?.call(el, el.value.slice(0, -code.length));
            el.dispatchEvent(new Event("input", { bubbles: true }));
          }
          cb.current(code);
        }
        return;
      }
      if (e.key.length === 1) { buf.current += e.key; times.current.push(now); }
    };
    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, [enabled]);
}
