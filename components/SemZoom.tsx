"use client";
import { useEffect } from "react";

// O iPhone ignora o "user-scalable=no" do viewport, então o gesto é barrado aqui.
export default function SemZoom() {
  useEffect(() => {
    const barrar = (e: Event) => e.preventDefault();

    // pinça de dois dedos (Safari)
    document.addEventListener("gesturestart", barrar as EventListener);
    document.addEventListener("gesturechange", barrar as EventListener);
    document.addEventListener("gestureend", barrar as EventListener);

    // pinça pelo toque
    const doisDedos = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault(); };
    document.addEventListener("touchstart", doisDedos, { passive: false });
    document.addEventListener("touchmove", doisDedos, { passive: false });

    // toque duplo
    let ultimo = 0;
    const toqueDuplo = (e: TouchEvent) => {
      const agora = Date.now();
      if (agora - ultimo < 320) e.preventDefault();
      ultimo = agora;
    };
    document.addEventListener("touchend", toqueDuplo, { passive: false });

    return () => {
      document.removeEventListener("gesturestart", barrar as EventListener);
      document.removeEventListener("gesturechange", barrar as EventListener);
      document.removeEventListener("gestureend", barrar as EventListener);
      document.removeEventListener("touchstart", doisDedos);
      document.removeEventListener("touchmove", doisDedos);
      document.removeEventListener("touchend", toqueDuplo);
    };
  }, []);

  return null;
}
