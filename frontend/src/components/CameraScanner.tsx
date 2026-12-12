"use client";

import { useEffect, useRef, useState } from "react";
import { Modal } from "./ui";

/** Scan barcodes / QR codes with the device camera (phone, tablet or webcam). */
export function CameraScanner({ open, onClose, onScan }: { open: boolean; onClose: () => void; onScan: (code: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; isScanning: boolean } | null>(null);
  const cb = useRef(onScan);
  useEffect(() => { cb.current = onScan; }, [onScan]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      const { Html5Qrcode, Html5QrcodeSupportedFormats: F } = await import("html5-qrcode");
      if (cancelled) return;
      const scanner = new Html5Qrcode("camera-scanner-region", {
        verbose: false,
        formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.QR_CODE, F.DATA_MATRIX],
      });
      scannerRef.current = scanner;
      try {
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 280, height: 140 } },
          (text) => { cb.current(text); onClose(); },
          () => {},
        );
      } catch (e) {
        setError("Camera not available: " + ((e as Error)?.message ?? String(e)) + ". Allow camera permission or use a USB scanner / type the code.");
      }
    })();
    return () => {
      cancelled = true;
      const s = scannerRef.current;
      if (s?.isScanning) s.stop().catch(() => {});
      scannerRef.current = null;
    };
  }, [open, onClose]);

  return (
    <Modal open={open} onClose={onClose} title="Scan with camera" size="sm">
      <div id="camera-scanner-region" className="overflow-hidden rounded-lg bg-slate-900" style={{ minHeight: 240 }} />
      {error ? <p className="mt-3 text-sm text-rose-600">{error}</p> : <p className="mt-3 text-xs text-slate-500">Point the camera at the barcode on the medicine pack.</p>}
    </Modal>
  );
}
