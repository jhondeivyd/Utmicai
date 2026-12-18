"use client";
import { useState } from "react";
import { Logo } from "@/components/Icon";
import SaveButton from "@/components/SaveButton";

type Props = {
  wsId: string;
  nome: string;
  moeda: string;
  inicial: { pending: boolean; approved: boolean; value: string; product: boolean; campaign: boolean; dashname: boolean; hours: number[]; style: string };
  acao: (fd: FormData) => void;
};

const ESTILOS: [string, string, string][] = [
  ["lucro", "Status de Lucro", "Só o lucro e o ROAS do dia"],
  ["detalhado", "Resumo Detalhado", "Faturamento, gastos, lucro, ROAS, ROI, CPA"],
  ["criativas", "Notificações Criativas", "Mensagens divertidas com o lucro do dia"]
];

export default function FormNotificacoes({ wsId, nome, moeda, inicial, acao }: Props) {
  const [v, setV] = useState(inicial);
  const muda = (p: Partial<typeof inicial>) => setV((x) => ({ ...x, ...p }));
  const dinheiro = (n: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: moeda || "EUR" }).format(n);

  const hora = (h: number) =>
    v.hours.includes(h) ? muda({ hours: v.hours.filter((x) => x !== h) }) : muda({ hours: [...v.hours, h].sort((a, b) => a - b) });

  return (
    <form action={acao}>
      <input type="hidden" name="ws" value={wsId} />
      {v.hours.map((h) => <input key={h} type="hidden" name={`h${h}`} value="on" />)}
      <input type="hidden" name="style" value={v.style} />
      {(["pending", "approved", "product", "campaign", "dashname"] as const).map((k) => (
        <input key={k} type="hidden" name={k} value={v[k] ? "1" : "0"} />
      ))}
      <input type="hidden" name="value" value={v.value} />

      <div className="grid g-adv">
        <div className="card form">
          <h2>Avisos de Venda</h2>
          <p className="note">Chegam no celular de quem instalou o UtmCai, mesmo com o app fechado.</p>

          <label>Enviar vendas pendentes
            <select className="input" value={v.pending ? "1" : "0"} onChange={(e) => muda({ pending: e.target.value === "1" })}>
              <option value="1">Habilitado</option><option value="0">Desabilitado</option>
            </select>
            <span className="note">Aviso quando entra um Pix/boleto ainda por pagar.</span></label>

          <label>Enviar vendas aprovadas
            <select className="input" value={v.approved ? "1" : "0"} onChange={(e) => muda({ approved: e.target.value === "1" })}>
              <option value="1">Habilitado</option><option value="0">Desabilitado</option>
            </select>
            <span className="note">Aviso a cada venda aprovada.</span></label>

          <label>Valor da venda
            <select className="input" value={v.value} onChange={(e) => muda({ value: e.target.value })}>
              <option value="comissao">Comissão (líquido, depois de taxas)</option>
              <option value="total">Valor total pago</option>
            </select></label>

          <label>Nome do produto
            <select className="input" value={v.product ? "1" : "0"} onChange={(e) => muda({ product: e.target.value === "1" })}>
              <option value="1">Mostrar</option><option value="0">Esconder</option>
            </select></label>

          <label>Valor de utm_campaign
            <select className="input" value={v.campaign ? "1" : "0"} onChange={(e) => muda({ campaign: e.target.value === "1" })}>
              <option value="1">Mostrar</option><option value="0">Esconder</option>
            </select></label>

          <label>Nome do dashboard
            <select className="input" value={v.dashname ? "1" : "0"} onChange={(e) => muda({ dashname: e.target.value === "1" })}>
              <option value="1">Mostrar</option><option value="0">Esconder</option>
            </select></label>

          <h2 style={{ marginTop: 6 }}>Prévia do aviso</h2>
          <div className="preview"><div className="ic"><Logo size={18} /></div><div>
            <b>🔁 Assinatura · 3ª cobrança{v.dashname ? ` · ${nome}` : ""}</b>
            <div className="note">
              {v.value === "comissao" ? "Comissão" : "Valor"}: {dinheiro(84.9)}
              {v.product ? " · App Espião" : ""}
              {v.campaign ? " · [PF385] [PT]" : ""}
            </div>
          </div></div>
          {!v.approved && !v.pending && <p className="note aviso-erro">Com os dois desabilitados você não recebe nenhum aviso de venda.</p>}
        </div>

        <div className="card form">
          <h2>Resumo do Dia</h2>
          <p className="note">Um resumo do dashboard nos horários que escolher (no fuso do dashboard).</p>

          <h2 style={{ fontSize: 13, margin: "4px 0 0" }}>Horários</h2>
          {[8, 12, 18, 23].map((h) => (
            <label key={h} className="toggle-row" style={{ display: "flex" }}>Resumo das {String(h).padStart(2, "0")}:00
              <input type="checkbox" className="chk" checked={v.hours.includes(h)} onChange={() => hora(h)} /></label>
          ))}
          {!v.hours.length && <p className="note">Nenhum horário escolhido: não recebe resumo.</p>}

          <h2 style={{ fontSize: 13, margin: "8px 0 0" }}>O que vem no resumo</h2>
          {ESTILOS.map(([val, l, d]) => (
            <label key={val} className="radio-card">
              <input type="radio" checked={v.style === val} onChange={() => muda({ style: val })} />
              <div><b>{l}</b><div className="note">{d}</div></div></label>
          ))}

          <h2 style={{ marginTop: 6 }}>Prévia do resumo</h2>
          <div className="preview"><div className="ic"><Logo size={18} /></div><div>
            {v.style === "criativas"
              ? <><b>Dois reais ou um lucro misterioso? 🤑</b><div className="note">Parabéns! Você teve {dinheiro(149.43)} de lucro até às 12h · {nome} 🎉</div></>
              : v.style === "lucro"
                ? <><b>🟢 {nome} · hoje até às 12h</b><div className="note">Lucro: {dinheiro(149.43)} · ROAS 2,10</div></>
                : <><b>📊 Resumo de hoje até às 12h · {nome}</b><div className="note">Faturamento {dinheiro(312.0)} · Gastos {dinheiro(148.2)} · Lucro {dinheiro(149.43)} · ROAS 2,10 · ROI 100,8% · CPA {dinheiro(4.12)}</div></>}
          </div></div>
        </div>
      </div>

      <div className="barra-salvar">
        <SaveButton>Salvar notificações</SaveButton>
      </div>
    </form>
  );
}
