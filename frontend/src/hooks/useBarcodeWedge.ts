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
          const typed = code.replace(/\x1D/g, "");
          if (el && "value" in el && typeof el.value === "string" && el.value.endsWith(typed)) {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
            setter?.call(el, el.value.slice(0, -typed.length));
            el.dispatchEvent(new Event("input", { bubbles: true }));
          }
          cb.current(code);
        }
        return;
      }
      // GS1 2D codes contain an invisible group separator (GS, ASCII 29). Scanners in keyboard mode send it
      // as Ctrl+] (or an unidentified key); keep it so batch and serial number are not glued together.
      if ((e.ctrlKey && e.key === "]") || (e.key === "Unidentified" && buf.current.length > 0)) {
        e.preventDefault(); buf.current += "\x1D"; times.current.push(now); return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { buf.current += e.key; times.current.push(now); }
    };
    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, [enabled]);
}
