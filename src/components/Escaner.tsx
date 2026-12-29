"use client";

import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, IScannerControls } from "@zxing/browser";

type DetectorNativo = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

// Lee códigos con la cámara. Usa BarcodeDetector cuando el navegador lo trae (Chrome y Android)
// y, si no, ZXing (JavaScript) sobre los mismos fotogramas: así funciona también en Safari y iPhone.
// Si no hay cámara o permiso, el personal escribe el código o usa un lector USB.
export default function Escaner({ destino = "/escanear" }: { destino?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<"iniciando" | "activa" | "sin-soporte" | "sin-permiso">("iniciando");
  const [motor, setMotor] = useState<"nativo" | "javascript" | null>(null);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setEstado("sin-soporte");
      return;
    }
    let activo = true;
    let stream: MediaStream | null = null;
    let timer: number | undefined;
    let controles: IScannerControls | null = null;

    const irA = (codigo: string) => {
      if (!activo) return;
      activo = false;
      window.location.assign(destino + (destino.includes("?") ? "&" : "?") + "codigo=" + encodeURIComponent(codigo));
    };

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

      const Nativo = (window as unknown as { BarcodeDetector?: new (o: object) => DetectorNativo }).BarcodeDetector;
      if (Nativo) {
        setMotor("nativo");
        const detector = new Nativo({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "qr_code"] });
        const revisar = async () => {
          if (!activo || !video.current) return;
          try {
            const codigos = await detector.detect(video.current);
            if (codigos.length > 0) return irA(codigos[0].rawValue);
          } catch {
            // Un fotograma sin código no es error.
          }
          timer = window.setTimeout(revisar, 250);
        };
        revisar();
      } else {
        setMotor("javascript");
        const lector = new BrowserMultiFormatReader();
        controles = await lector.decodeFromVideoElement(video.current, (resultado) => {
          if (resultado) irA(resultado.getText());
        });
        if (!activo) controles.stop();
      }
    })();

    return () => {
      activo = false;
      if (timer) window.clearTimeout(timer);
      controles?.stop();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [destino]);

  if (estado === "sin-soporte" || estado === "sin-permiso") {
    return (
      <p className="aviso" role="status">
        {estado === "sin-permiso"
          ? "No tenemos permiso para usar la cámara. Puedes escribir el código abajo o usar un lector USB."
          : "Este navegador no puede usar la cámara. Escribe el código abajo o usa un lector USB."}
      </p>
    );
  }
  return (
    <div className="visor">
      <video ref={video} playsInline muted aria-label="Vista de la cámara para leer el código de barras" />
      <p className="visor-estado" role="status">
        {estado === "iniciando"
          ? "Preparando la cámara…"
          : `Apunta la cámara al código de barras o QR de la caja.${motor === "javascript" ? " Lector de respaldo activo." : ""}`}
      </p>
    </div>
  );
}
