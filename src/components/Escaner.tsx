"use client";

import { useEffect, useRef, useState } from "react";

// Lee códigos de barras con la cámara cuando el navegador lo permite (BarcodeDetector).
// Si no hay soporte o permiso, el personal puede escribir el código o usar un lector USB.
export default function Escaner({ destino = "/escanear" }: { destino?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<"iniciando" | "activa" | "sin-soporte" | "sin-permiso">("iniciando");

  useEffect(() => {
    const Detector = (window as unknown as { BarcodeDetector?: new (o: object) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setEstado("sin-soporte");
      return;
    }
    let stream: MediaStream | null = null;
    let activo = true;
    let timer: number | undefined;
    const detector = new Detector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "qr_code"] });

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      } catch {
        if (activo) setEstado("sin-permiso");
        return;
      }
      if (!activo || !video.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      video.current.srcObject = stream;
      await video.current.play().catch(() => undefined);
      setEstado("activa");
      const revisar = async () => {
        if (!activo || !video.current) return;
        try {
          const codigos = await detector.detect(video.current);
          if (codigos.length > 0) {
            activo = false;
            window.location.assign(destino + (destino.includes("?") ? "&" : "?") + "codigo=" + encodeURIComponent(codigos[0].rawValue));
            return;
          }
        } catch {
          // Un fotograma sin código no es error.
        }
        timer = window.setTimeout(revisar, 250);
      };
      revisar();
    })();

    return () => {
      activo = false;
      if (timer) window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (estado === "sin-soporte" || estado === "sin-permiso") {
    return (
      <p className="aviso" role="status">
        {estado === "sin-permiso"
          ? "No tenemos permiso para usar la cámara. Puedes escribir el código abajo o usar un lector USB."
          : "Este navegador no puede leer códigos con la cámara. Escribe el código abajo o usa un lector USB."}
      </p>
    );
  }
  return (
    <div className="visor">
      <video ref={video} playsInline muted aria-label="Vista de la cámara para leer el código de barras" />
      <p className="visor-estado" role="status">
        {estado === "iniciando" ? "Preparando la cámara…" : "Apunta la cámara al código de barras de la caja."}
      </p>
    </div>
  );
}
