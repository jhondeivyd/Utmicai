"use client";
import { useEffect, useState } from "react";
import { ULTIMA } from "@/lib/novidades";

// Bolinha vermelha no menu enquanto houver novidade por ler
export default function PontoNovidades() {
  const [novo, setNovo] = useState(false);
  useEffect(() => {
    try { setNovo(localStorage.getItem("utmcai_novidades") !== ULTIMA); } catch {}
  }, []);
  return novo ? <span className="ponto-novo" /> : null;
}
