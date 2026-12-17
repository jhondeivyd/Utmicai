"use client";
import { useFormStatus } from "react-dom";

// Botão de envio que mostra que está a trabalhar: roda uma catraca e bloqueia
// até a ação terminar, para a pessoa ver que o clique foi registado.
export default function SaveButton({ children, aguarde = "A guardar…", className = "btn", title }:
  { children: React.ReactNode; aguarde?: string; className?: string; title?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} title={title} disabled={pending} aria-busy={pending}>
      {pending && <span className="spin" aria-hidden />}
      {pending ? aguarde : children}
    </button>
  );
}
