"use client";
import { useEffect, useState } from "react";

// Leva a pessoa de volta ao painel sozinho, com botão caso o reencaminhamento não aconteça
export default function Voltar({ destino }: { destino: string }) {
  const [falta, setFalta] = useState(3);

  useEffect(() => {
    const relogio = setInterval(() => setFalta((n) => (n > 0 ? n - 1 : 0)), 1000);
    const ida = setTimeout(() => { window.location.href = destino; }, 3000);
    return () => { clearInterval(relogio); clearTimeout(ida); };
  }, [destino]);

  return (
    <>
      <p className="note">A voltar ao painel{falta > 0 ? ` em ${falta}s` : ""}…</p>
      <a className="btn" href={destino}>Voltar ao UtmCai agora</a>
    </>
  );
}
