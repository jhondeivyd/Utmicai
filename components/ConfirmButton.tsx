"use client";
import { useFormStatus } from "react-dom";

// Botão que pede confirmação e depois mostra a catraca enquanto o Meta responde
export default function ConfirmButton({ msg, className, title, children, aguarde }:
  { msg: string; className?: string; title?: string; children: React.ReactNode; aguarde?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      className={(className || "") + (pending ? " a-trabalhar" : "")}
      title={pending ? "Enviando ao Meta…" : title}
      disabled={pending}
      aria-busy={pending}
      onClick={(e) => { if (!window.confirm(msg)) e.preventDefault(); }}
    >
      {pending && <span className="spin" aria-hidden />}
      {pending && aguarde ? aguarde : children}
    </button>
  );
}
