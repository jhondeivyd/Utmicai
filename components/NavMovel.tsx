"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import PontoNovidades from "./PontoNovidades";
import Icon, { Logo } from "./Icon";
import { WS_PAGES } from "./Nav";

type W = { id: string; name: string; role: string };

// Barra de baixo + gaveta: a navegação do UtmCai no celular.
export default function NavMovel({ list, current, isAdmin, nome, papel, sair }:
  { list: W[]; current?: string; isAdmin: boolean; nome: string; papel: string; sair: React.ReactNode }) {
  const p = usePathname() || "";
  const [gaveta, setGaveta] = useState(false);
  const [aberto, setAberto] = useState<string | null>(current || null);

  useEffect(() => { setGaveta(false); }, [p]);
  useEffect(() => {
    document.body.style.overflow = gaveta ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [gaveta]);

  const atalhos: [string, string, string][] = [
    ["/dashboard", "Resumo", "dashboard"],
    ["/campanhas", "Meta", "meta"],
    ["/vendas", "Pedidos", "sales"],
    ["/relatorios", "Relatórios", "report"]
  ];

  return (
    <>
      <nav className="tabbar">
        {atalhos.map(([href, label, icone]) => (
          <Link key={href} href={href} prefetch className={p.startsWith(href) ? "on" : ""}>
            <Icon name={icone} size={20} /><span>{label}</span>
          </Link>
        ))}
        <button onClick={() => setGaveta(true)} className={gaveta ? "on" : ""}>
          <Icon name="more" size={20} /><span>Menu</span>
        </button>
      </nav>

      {gaveta && (
        <div className="gaveta-fundo" onClick={() => setGaveta(false)}>
          <div className="gaveta" onClick={(e) => e.stopPropagation()}>
            <div className="gaveta-topo">
              <div className="brand" style={{ margin: 0 }}><Logo size={26} /><b>Utm<span>Cai</span></b></div>
              <button className="btn btn-ghost btn-sm" onClick={() => setGaveta(false)} aria-label="Fechar"><Icon name="close" size={16} /></button>
            </div>

            <div className="gaveta-quem">
              <div><b>{nome}</b><div className="note">{papel}</div></div>
            </div>

            <div className="gaveta-lista">
              {list.map((w) => {
                const atual = w.id === current, expandido = aberto === w.id;
                const podeEditar = isAdmin || w.role === "owner";
                return (
                  <div key={w.id}>
                    <button className={"ws-row" + (atual ? " cur" : "") + (expandido ? " open" : "")}
                      onClick={() => setAberto(expandido ? null : w.id)}>
                      <Icon name="box" size={16} /><span className="ws-n">{w.name}</span>
                      <span className="caret"><Icon name="chevron" size={13} /></span>
                    </button>
                    {expandido && (
                      <div className="ws-sub">
                        {WS_PAGES.filter(([, , , edit]) => !edit || podeEditar).map(([href, label, icone]) => (
                          atual
                            ? <Link key={href} href={href} prefetch className={p.startsWith(href) ? "on" : ""}><Icon name={icone} size={16} />{label}</Link>
                            : <a key={href} href={`/api/ws?id=${w.id}&to=${encodeURIComponent(href)}`}><Icon name={icone} size={16} />{label}</a>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              {!list.length && <div className="note" style={{ padding: "4px 12px" }}>Nenhum dashboard ainda.</div>}

              <div className="sep" />
              <Link href="/novidades" className={p.startsWith("/novidades") ? "on" : ""}><Icon name="star" />Novidades<PontoNovidades /></Link>
              <Link href="/minha-conta" className={p.startsWith("/minha-conta") ? "on" : ""}><Icon name="user" />Minha conta</Link>
              <Link href="/avancado" className={p.startsWith("/avancado") ? "on" : ""}><Icon name="gear" />Avançado</Link>
              <div className="gaveta-sair">{sair}</div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
