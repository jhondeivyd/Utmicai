import { Logo } from "@/components/Icon";
import Voltar from "./Voltar";

export const dynamic = "force-dynamic";

// Página final do link de conexão (aberta no navegador multilogin)
export default async function Ligado({ searchParams }: { searchParams: Promise<{ e?: string; nome?: string; ws?: string }> }) {
  const sp = await searchParams;
  const erro = sp.e;
  const destino = "/integracoes?tab=anuncios";
  return (
    <div className="login">
      <div className="card form" style={{ textAlign: "center", gap: 14 }}>
        <div className="brand" style={{ justifyContent: "center", margin: 0 }}><Logo /><b>Utm<span>Cai</span></b></div>
        {erro ? (
          <>
            <h2 style={{ margin: 0 }}>Não foi possível conectar</h2>
            <p className="note">{erro}</p>
            <a className="btn" href={destino}>Voltar ao UtmCai</a>
          </>
        ) : (
          <>
            <div style={{ fontSize: 40, lineHeight: 1 }}>✅</div>
            <h2 style={{ margin: 0 }}>Facebook ligado{sp.nome ? ` — ${sp.nome}` : ""}</h2>
            <Voltar destino={destino} />
            <p className="note">Se nada acontecer, carregue no botão acima. Depois escolha as contas de anúncio em Integrações → Anúncios.</p>
          </>
        )}
      </div>
    </div>
  );
}
