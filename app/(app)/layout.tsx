import Link from "next/link";
import { getContext } from "@/lib/session";
import Nav from "@/components/Nav";
import NavMovel from "@/components/NavMovel";
import AvisoPush from "@/components/AvisoPush";
import SemZoom from "@/components/SemZoom";
import Icon, { Logo } from "@/components/Icon";
import { logout } from "../login/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getContext();
  const who = ctx.fullName || ctx.user.email?.split("@")[0] || "";
  const ini = who.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((x: string) => x[0]?.toUpperCase()).join("") || "U";
  const papel = ctx.isAdmin ? "Administrador" : ctx.canEdit ? "Gestor" : "Visualizador";
  const botaoSair = <form action={logout}><button className="nav-out"><Icon name="logout" size={16} />Sair</button></form>;

  return (
    <div className="shell">
      <aside className="side">
        <Link href="/dashboard" className="brand"><Logo /><b>Utm<span>Cai</span></b></Link>
        <Nav list={ctx.workspaces} current={ctx.ws?.id} isAdmin={ctx.isAdmin} />
        <div className="side-foot">{botaoSair}</div>
      </aside>
      <div className="main-wrap">
        <header className="appbar">
          <Link href="/dashboard" className="appbar-logo" aria-label="UtmCai"><Logo size={26} /></Link>
          <div className="appbar-t">{ctx.ws ? <>Dashboard - <b>{ctx.ws.name}</b></> : <b>UtmCai</b>}</div>
          <div className="appbar-u">
            <div className="appbar-quem"><b>{who}</b><div className="note">{papel}</div></div>
            <Link href="/minha-conta" className="avatar">{ini}</Link>
          </div>
        </header>
        <main className="main">
          {children}
        </main>
      </div>
      <SemZoom />
      <AvisoPush />
      <NavMovel list={ctx.workspaces} current={ctx.ws?.id} isAdmin={ctx.isAdmin} nome={who} papel={papel} sair={botaoSair} />
    </div>
  );
}
