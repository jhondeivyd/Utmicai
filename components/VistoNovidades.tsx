"use client";
import { useEffect } from "react";
import { ULTIMA } from "@/lib/novidades";

// Marca as novidades como lidas quando a pessoa abre a página
export default function VistoNovidades() {
  useEffect(() => { try { localStorage.setItem("utmcai_novidades", ULTIMA); } catch {} }, []);
  return null;
}
