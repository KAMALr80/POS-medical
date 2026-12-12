"use client";

import { useEffect, useRef } from "react";

export function Barcode({ value, height = 40, width = 1.6, fontSize = 12 }: { value: string; height?: number; width?: number; fontSize?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!ref.current || !value) return;
    import("jsbarcode").then(({ default: JsBarcode }) => {
      const format = /^\d{13}$/.test(value) ? "EAN13" : "CODE128";
      try { JsBarcode(ref.current, value, { format, height, width, fontSize, margin: 4 }); }
      catch { JsBarcode(ref.current, value, { format: "CODE128", height, width, fontSize, margin: 4 }); }
    });
  }, [value, height, width, fontSize]);
  return <svg ref={ref} />;
}
