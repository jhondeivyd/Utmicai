"use client";
import { useEffect, useState } from "react";

function paraBytes(base64: string) {
  const s = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(s);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export default function AppMovel() {
  const [prompt, setPrompt] = useState<any>(null);
  const [instalado, setInstalado] = useState(false);
  const [estado, setEstado] = useState<"a-ver" | "desligado" | "ligado" | "negado" | "sem-suporte">("a-ver");
  const [aTrabalhar, setATrabalhar] = useState(false);
  const [recado, setRecado] = useState<string | null>(null);

  useEffect(() => {
    setInstalado(window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true);
    const guardar = (e: any) => { e.preventDefault(); setPrompt(e); };
    window.addEventListener("beforeinstallprompt", guardar);

    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) { setEstado("sem-suporte"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js").catch(() => null);
      if (!reg) { setEstado("sem-suporte"); return; }
      if (Notification.permission === "denied") { setEstado("negado"); return; }
      const sub = await reg.pushManager.getSubscription();
      setEstado(sub ? "ligado" : "desligado");
    })();

    return () => window.removeEventListener("beforeinstallprompt", guardar);
  }, []);

  const instalar = async () => {
    if (!prompt) return;
    prompt.prompt();
    const r = await prompt.userChoice.catch(() => null);
    if (r?.outcome === "accepted") setInstalado(true);
    setPrompt(null);
  };

  const ligar = async () => {
    setATrabalhar(true); setRecado(null);
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== "granted") { setEstado(permissao === "denied" ? "negado" : "desligado"); return; }
      const reg = await navigator.serviceWorker.ready;
      const { chave } = await (await fetch("/api/push/chave")).json();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: paraBytes(chave) });
      const r = await fetch("/api/push/subscrever", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub: sub.toJSON() })
      });
      if (!r.ok) throw new Error((await r.json()).erro || "não deu para guardar");
      setEstado("ligado");
      setRecado("Pronto. Vai receber um aviso a cada venda aprovada.");
    } catch (e: any) {
      setRecado(e?.message || "Não deu para ligar os avisos.");
    } finally { setATrabalhar(false); }
  };

  const desligar = async () => {
    setATrabalhar(true); setRecado(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscrever", {
          method: "DELETE", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint })
        });
        await sub.unsubscribe();
      }
      setEstado("desligado");
    } finally { setATrabalhar(false); }
  };

  const iphone = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);

  return (
    <div className="card form" id="appmovel">
      <div className="card-h">
        <h2>App no telemóvel</h2>
        <span className={"badge " + (estado === "ligado" ? "b-approved" : "b-pending")}>
          {estado === "ligado" ? "Avisos ligados" : "Avisos desligados"}
        </span>
      </div>

      {!instalado && (
        <>
          <p className="note">
            Instale o UtmCai como app: fica com ícone próprio, abre sem a barra do navegador e pode avisar das vendas.
          </p>
          {prompt
            ? <div><button className="btn" onClick={instalar}>Instalar app</button></div>
            : <p className="note">
                {iphone
                  ? "No iPhone: toque no botão de partilha do Safari e escolha “Adicionar ao ecrã principal”. Só depois disso é que os avisos funcionam."
                  : "No telemóvel abra este site no Chrome e use o menu ⋮ → “Adicionar ao ecrã principal”."}
              </p>}
        </>
      )}

      <p className="note">Receba um aviso no telemóvel a cada venda aprovada, mesmo com o UtmCai fechado.</p>

      {estado === "sem-suporte" && <p className="note">Este navegador não suporta avisos.</p>}
      {estado === "negado" && <p className="note">Os avisos foram bloqueados. Liberte-os nas definições do navegador para este site e volte aqui.</p>}
      {estado === "desligado" && <div><button className="btn" onClick={ligar} disabled={aTrabalhar}>{aTrabalhar ? "A ligar…" : "Ativar avisos de venda"}</button></div>}
      {estado === "ligado" && <div className="inline">
        <button className="btn btn-ghost" onClick={desligar} disabled={aTrabalhar}>{aTrabalhar ? "A desligar…" : "Desligar avisos neste aparelho"}</button>
      </div>}

      {recado && <p className="note ok">{recado}</p>}
    </div>
  );
}
