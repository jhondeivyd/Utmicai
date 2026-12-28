"use client";
import { useEffect, useRef, useState } from "react";

// Toca um som de caixa registradora quando cai venda nova, com o painel aberto.
// O navegador só deixa tocar som depois de um clique na página, por isso
// destravamos o áudio no primeiro toque do usuário.
const CHAVE = "utmcai_som_venda";
const INTERVALO = 20000;

export default function SomDeVenda() {
  const [ligado, setLigado] = useState(true);
  const audio = useRef<HTMLAudioElement | null>(null);
  const destravado = useRef(false);
  const marco = useRef<string | null>(null);
  const ligadoRef = useRef(true);

  useEffect(() => { ligadoRef.current = ligado; }, [ligado]);

  useEffect(() => {
    try {
      const salvo = localStorage.getItem(CHAVE);
      if (salvo !== null) setLigado(salvo === "1");
    } catch {}

    const a = new Audio("/venda.mp3");
    a.preload = "auto";
    a.volume = 0.7;
    audio.current = a;

    // destrava o áudio no primeiro clique/toque em qualquer lugar da página
    const destravar = () => {
      if (destravado.current) return;
      destravado.current = true;
      a.volume = 0;
      a.play().then(() => { a.pause(); a.currentTime = 0; a.volume = 0.7; })
        .catch(() => { a.volume = 0.7; });
    };
    document.addEventListener("pointerdown", destravar, { once: true });

    let vivo = true;
    let timer: any;

    const tocar = (quantas: number) => {
      const a2 = audio.current;
      if (!a2) return;
      let i = 0;
      const uma = () => {
        a2.currentTime = 0;
        a2.play().catch(() => {});
        i++;
        if (i < Math.min(quantas, 3)) setTimeout(uma, 1600);
      };
      uma();
    };

    const bater = async () => {
      try {
        const u = marco.current ? `/api/pulso?desde=${encodeURIComponent(marco.current)}` : "/api/pulso";
        const r = await fetch(u, { cache: "no-store" });
        if (!r.ok) return;
        const d = await r.json();
        if (!vivo) return;
        if (d.novas > 0 && ligadoRef.current) tocar(d.novas);
        if (d.at) marco.current = d.at;
      } catch {}
    };

    bater();
    timer = setInterval(bater, INTERVALO);
    return () => { vivo = false; clearInterval(timer); document.removeEventListener("pointerdown", destravar); };
  }, []);

  const alternar = () => {
    const novo = !ligado;
    setLigado(novo);
    try { localStorage.setItem(CHAVE, novo ? "1" : "0"); } catch {}
    const a = audio.current;
    if (novo && a) { destravado.current = true; a.currentTime = 0; a.play().catch(() => {}); }
  };

  return (
    <button type="button" onClick={alternar} className="btn btn-sm som-venda"
      title={ligado ? "Som de venda ligado — clique para desligar" : "Som de venda desligado — clique para ligar e ouvir"}
      aria-pressed={ligado}>
      {ligado ? "🔔" : "🔕"}
    </button>
  );
}
