"use client";
import { useFormStatus } from "react-dom";

// Botão que mostra que está a trabalhar, para a pessoa ver que o clique foi registado
export default function SaveButton({ children, aguarde = "A guardar…", className = "btn" }:
  { children: React.ReactNode; aguarde?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending} aria-busy={pending}
      style={pending ? { opacity: 0.7, cursor: "progress" } : undefined}>
      {pending ? aguarde : children}
    </button>
  );
}
