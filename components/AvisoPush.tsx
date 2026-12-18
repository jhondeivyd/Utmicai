"use client";
import { useEffect, useState } from "react";

// Quando o UtmCai é aberto a partir do ícone da Tela de Início (iPhone ou Android),
// pergunta uma vez se a pessoa quer receber aviso de cada venda.
// O iPhone só deixa pedir a permissão a partir de um toque, por isso há botão.

const ADIADO = "utmcai_avisos_adiados";
const DIAS = 7;

function paraBytes(base64: string) {
  const s = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(s);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function subscrever(reg: ServiceWorkerRegistration) {
  const { chave } = await (await fetch("/api/push/chave")).json();
  if (!chave) throw new Error("avisos ainda não configurados");
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: paraBytes(chave) }));
  const r = await fetch("/api/push/subscrever", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sub: sub.toJSON() })
  });
  if (!r.ok) throw new Error("não foi possível salvar o aviso");
}

export default function AvisoPush() {
  const [mostrar, setMostrar] = useState(false);
  const [aTrabalhar, setATrabalhar] = useState(false);
  const [feito, setFeito] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    const instalado =
      window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
    if (!instalado) return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;

    (async () => {
      const reg = await navigator.serviceWorker.register("/sw.js").catch(() => null);
      if (!reg) return;

      // já aceitou: garante que este dispositivo continua registado (o iPhone esquece-se às vezes)
      if (Notification.permission === "granted") { subscrever(reg).catch(() => {}); return; }
      if (Notification.permission === "denied") return;

      const adiado = Number(localStorage.getItem(ADIADO) || 0);
      if (Date.now() - adiado < DIAS * 86400000) return;
      setTimeout(() => setMostrar(true), 900);
    })();
  }, []);

  const ativar = async () => {
    setATrabalhar(true); setErro(null);
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== "granted") { setMostrar(false); return; }
      await subscrever(await navigator.serviceWorker.ready);
      setFeito(true);
      setTimeout(() => setMostrar(false), 2200);
    } catch (e: any) {
      setErro(e?.message || "Não foi possível ativar os avisos.");
    } finally { setATrabalhar(false); }
  };

  const agoraNao = () => {
    localStorage.setItem(ADIADO, String(Date.now()));
    setMostrar(false);
  };

  if (!mostrar) return null;

  return (
    <div className="aviso-fundo" onClick={agoraNao}>
      <div className="aviso" onClick={(e) => e.stopPropagation()}>
        {feito ? (
          <>
            <div className="aviso-ico">✓</div>
            <h3>Avisos ativados</h3>
            <p>Você vai receber um aviso neste celular a cada venda aprovada.</p>
          </>
        ) : (
          <>
            <div className="aviso-ico">🔔</div>
            <h3>Quer ser avisado das vendas?</h3>
            <p>Receba um aviso no seu celular a cada venda aprovada, mesmo com o UtmCai fechado.</p>
            {erro && <p className="note aviso-erro">{erro}</p>}
            <button className="btn aviso-sim" onClick={ativar} disabled={aTrabalhar}>
              {aTrabalhar ? <><span className="spin" />Ativando…</> : "Ativar avisos"}
            </button>
            <button className="btn btn-ghost" onClick={agoraNao} disabled={aTrabalhar}>Agora não</button>
          </>
        )}
      </div>
    </div>
  );
}
