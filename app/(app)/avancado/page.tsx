import Link from "next/link";
import { getContext } from "@/lib/session";
import { admin } from "@/lib/supabase/admin";
import { TIMEZONES, CURRENCIES, VIEW_TYPES, tzLabel, curLabel, viewLabel } from "@/lib/options";
import Icon from "@/components/Icon";
import ConfirmButton from "@/components/ConfirmButton";
import { saveDashboard, deleteDashboard, addCollaborator, removeCollaborator, setSignup, saveMetaApp } from "./actions";
import { appUrl } from "@/lib/appurl";
import CopyBox from "@/components/CopyBox";
import SaveButton from "@/components/SaveButton";

const YN = ({ name, value }: { name: string; value: boolean }) => (
  <select className="input" name={name} defaultValue={value ? "1" : "0"}><option value="1">Habilitado</option><option value="0">Não habilitado</option></select>
);

export default async function Avancado({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const ctx = await getContext();
  const db = admin();
  const ids = ctx.workspaces.map((w) => w.id);
  const [{ data: wss }, { data: mem }] = await Promise.all([
    ids.length ? db.from("workspaces").select("id,name,description,timezone,currency,view_type,count_shipping,count_interest,meta_cache,utm_filter").in("id", ids).order("created_at") : Promise.resolve({ data: [] as any[] }),
    ids.length ? db.from("members").select("workspace_id,user_id,role").in("workspace_id", ids) : Promise.resolve({ data: [] as any[] })
  ]);
  const uids = [...new Set((mem || []).map((m: any) => m.user_id))];
  const { data: profs } = uids.length ? await db.from("profiles").select("user_id,email").in("user_id", uids) : { data: [] as any[] };
  const email = (u: string) => (profs || []).find((p: any) => p.user_id === u)?.email || u.slice(0, 8);
  const manageable = ctx.workspaces.filter((w) => ctx.isAdmin || w.role === "owner");
  const editing: any = sp.edit ? (wss || []).find((w: any) => w.id === sp.edit) : sp.new ? { timezone: "Europe/Lisbon", currency: "EUR", view_type: "normal", count_interest: true, meta_cache: true } : null;
  const msg = sp.m ? decodeURIComponent(sp.m) : null;
  let signupOpen = false, users: any[] = [], wsCount: Record<string, number> = {}, metaApp = { id: "", secret: false, cfg: "" };
  if (ctx.isAdmin) {
    const [{ data: st }, { data: us }, { data: allMem }, { data: appRows }] = await Promise.all([
      db.from("app_settings").select("value").eq("key", "signup_open").maybeSingle(),
      db.from("profiles").select("user_id,email,full_name,is_admin,created_at").order("created_at", { ascending: false }).limit(200),
      db.from("members").select("user_id,role"),
      db.from("app_settings").select("key,value").in("key", ["meta_app_id", "meta_app_secret", "meta_config_id"])
    ]);
    const pick = (k: string) => (appRows || []).find((x: any) => x.key === k)?.value || "";
    metaApp = { id: pick("meta_app_id"), secret: !!pick("meta_app_secret"), cfg: pick("meta_config_id") };
    signupOpen = st?.value === "true";
    users = us || [];
    for (const m of allMem || []) if (m.role === "owner") wsCount[m.user_id] = (wsCount[m.user_id] || 0) + 1;
  }
  const app = await appUrl();

  const cartaoApp = ctx.isAdmin ? (
        <div className="card form" id="appfb" style={{ marginTop: 14 }}>
          <div className="card-h"><h2>App do Facebook (para o botão “Conectar com Facebook”)</h2>
            <span className={"badge " + (metaApp.id && metaApp.secret ? "b-approved" : "b-pending")}>{metaApp.id && metaApp.secret ? "Configurada" : "Por configurar"}</span></div>
          <p className="note">Crie uma app em developers.facebook.com (tipo “Empresa”, produto “Login do Facebook”) e cole aqui os dados. Depois, cada dashboard liga-se com um clique, sem copiar tokens.</p>
          <CopyBox label="URL de redirecionamento válido — cole nas configurações do Login do Facebook da sua app" value={`${app}/api/meta/callback`} />
          <form action={saveMetaApp} className="form">
            <div className="row2">
              <label>ID da App<input className="input" autoComplete="off" data-1p-ignore data-lpignore="true" name="meta_app_id" defaultValue={metaApp.id} placeholder="ex.: 1234567890123456" /></label>
              <label>Chave secreta da App {metaApp.secret ? <span className="ok">• definida</span> : <span className="mut">• vazia</span>}
                <input className="input" name="meta_app_secret" type="password" autoComplete="new-password" data-1p-ignore data-lpignore="true" placeholder={metaApp.secret ? "deixe vazio para manter" : "cole aqui"} /></label>
            </div>
            <label>ID da configuração de Login para Empresas <span className="mut">• opcional</span>
              <input className="input" autoComplete="off" data-1p-ignore data-lpignore="true" name="meta_config_id" defaultValue={metaApp.cfg} placeholder="ex.: 1879033729913962" /></label>
            <p className="note">Se a sua app usa “Login do Facebook para Empresas”, cole aqui o ID da configuração. As permissões passam a vir dela e o acesso às contas não expira.</p>
            <div className="inline"><SaveButton>Salvar App</SaveButton>
              {metaApp.id && <label className="note inline"><input type="checkbox" name="clear_app" /> remover a app</label>}</div>
          </form>
        </div>
  ) : null;

  return (
    <>
      {msg && <div className={"flash" + (msg.startsWith("e:") ? " e" : "")}>{msg.slice(msg.indexOf(":") + 1)}</div>}
      {ctx.isAdmin && !(metaApp.id && metaApp.secret) && <div style={{ marginBottom: 14 }}>{cartaoApp}</div>}
      <div className="grid g-adv">
        <div className="card">
          <div className="card-h"><h2>Dashboards</h2></div>
          <p className="note">Gerencie os seus dashboards. Cada um tem o seu fuso horário, moeda e conexões.</p>
          <div className="dash-list">
            {(wss || []).map((w: any) => (
              <div key={w.id} className={"dash-card" + (w.id === ctx.ws?.id ? " cur" : "")}>
                <div>
                  <b>{w.name}</b>
                  {w.description && <div className="note">{w.description}</div>}
                  <div className="dash-meta">
                    <span>{viewLabel(w.view_type)}</span><span>{tzLabel(w.timezone)}</span><span>{curLabel(w.currency)}</span>
                    {w.utm_filter && <span>Campanhas: {w.utm_filter}</span>}
                    <span>Contabilizar juros: {w.count_interest ? "habilitado" : "não habilitado"}</span>
                  </div>
                </div>
                <div className="dash-act">
                  <a className="btn btn-ghost btn-sm" href={`/api/ws?id=${w.id}&to=/dashboard`}>Abrir</a>
                  {manageable.some((m) => m.id === w.id) && <Link className="icon-btn" title="Editar" href={`/avancado?edit=${w.id}`}><Icon name="edit" size={15} /></Link>}
                  {(ctx.isAdmin || ctx.workspaces.find((x) => x.id === w.id)?.role === "owner") && (
                    <form action={deleteDashboard}><input type="hidden" name="id" value={w.id} />
                      <ConfirmButton className="icon-btn" title="Excluir" msg={`Excluir o dashboard "${w.name}" e TODOS os dados dele (vendas, campanhas, regras)? Isto não se pode desfazer.`}><Icon name="trash" size={15} /></ConfirmButton>
                    </form>
                  )}
                </div>
              </div>
            ))}
            {!(wss || []).length && <p className="mut">Ainda não há dashboards.</p>}
          </div>
          <Link className="btn" href="/avancado?new=1" style={{ marginTop: 14 }}>Novo Dashboard</Link>
        </div>

        <div className="card">
          <div className="card-h"><h2>Colaboradores</h2></div>
          <p className="note">Dê acesso a clientes ou à sua equipa. “Ver” só consulta; “Ver e configurar” também mexe em campanhas, regras e conexões.</p>
          {manageable.length > 0 ? (
            <form action={addCollaborator} className="form" style={{ marginTop: 10 }}>
              <div className="row2">
                <label>E-mail<input className="input" name="email" type="email" required /></label>
                <label>Senha inicial <span className="note">(só se for um usuário novo)</span><input className="input" name="password" type="text" autoComplete="new-password" data-1p-ignore data-lpignore="true" /></label>
              </div>
              <div className="row2">
                <label>Dashboard<select className="input" name="ws" defaultValue={ctx.ws?.id}>{manageable.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
                <label>Permissão<select className="input" name="role"><option value="viewer">Ver</option><option value="owner">Ver e configurar</option></select></label>
              </div>
              <div><SaveButton aguarde="Criando…">Novo Colaborador</SaveButton></div>
            </form>
          ) : <p className="mut">Só o dono do dashboard pode adicionar colaboradores.</p>}
          <div className="collab-list">
            {(mem || []).map((m: any) => (
              <form key={m.workspace_id + m.user_id} action={removeCollaborator} className="collab">
                <input type="hidden" name="ws" value={m.workspace_id} /><input type="hidden" name="user" value={m.user_id} />
                <div><b>{email(m.user_id)}</b><div className="note">{(wss || []).find((w: any) => w.id === m.workspace_id)?.name} · {m.role === "owner" ? "Ver e configurar" : "Ver"}</div></div>
                {manageable.some((w) => w.id === m.workspace_id) && <ConfirmButton className="btn btn-ghost btn-sm" msg="Remover o acesso deste colaborador?">Remover</ConfirmButton>}
              </form>
            ))}
          </div>
        </div>
      </div>

      {ctx.isAdmin && (
        <div className="grid g-adv" style={{ marginTop: 14 }}>
          <div className="card form">
            <div className="card-h"><h2>Cadastro de contas</h2><span className={"badge " + (signupOpen ? "b-approved" : "b-pending")}>{signupOpen ? "Aberto" : "Fechado"}</span></div>
            <p className="note">Com o cadastro aberto, qualquer pessoa com o link cria sua conta grátis e pode ter até 3 dashboards próprios. Cada um só vê os seus dados.</p>
            <CopyBox label="Link para enviar aos seus amigos" value={`${app}/cadastro`} />
            <form action={setSignup}><input type="hidden" name="open" value={signupOpen ? "0" : "1"} />
              <button className={signupOpen ? "btn btn-ghost" : "btn"}>{signupOpen ? "Fechar cadastro" : "Abrir cadastro"}</button></form>
          </div>
          <div className="card">
            <h2>Contas ({users.length})</h2>
            <div className="collab-list" style={{ marginTop: 6 }}>
              {users.map((u: any) => (
                <div key={u.user_id} className="collab">
                  <div><b>{u.full_name || u.email}</b><div className="note">{u.email} · {u.is_admin ? "Administrador" : `${wsCount[u.user_id] || 0} dashboard(s)`} · desde {new Date(u.created_at).toLocaleDateString("pt-PT")}</div></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {ctx.isAdmin && metaApp.id && metaApp.secret && cartaoApp}

      {editing && (
        <>
          <Link className="drawer-bg" href="/avancado" aria-label="Fechar" />
          <form action={saveDashboard} className="drawer form">
            <div className="card-h"><h2>{editing.id ? "Editar Dashboard" : "Novo Dashboard"}</h2><Link className="icon-btn" href="/avancado"><Icon name="close" size={15} /></Link></div>
            {editing.id && <input type="hidden" name="id" value={editing.id} />}
            <label>Nome<input className="input" name="name" defaultValue={editing.name || ""} placeholder="Ex.: Loja Itália" required /></label>
            <label>Descrição<input className="input" name="description" defaultValue={editing.description || ""} placeholder="Ex.: Contém apenas as vendas do Produto X" /></label>
            <label>Tipo de Visualização
              <select className="input" name="view_type" defaultValue={editing.view_type}>{VIEW_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              <span className="note">Normal: mostra o faturamento líquido (depois de taxas). Total: mostra o valor bruto pago pelo cliente.</span>
            </label>
            <label>Fuso horário
              <select className="input" name="timezone" defaultValue={editing.timezone}>{TIMEZONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              <span className="note">Use o mesmo fuso da conta de anúncios do Meta, para “hoje” bater certo.</span>
            </label>
            <label>Moeda da conta
              <select className="input" name="currency" defaultValue={editing.currency}>{CURRENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </label>
            <label>Filtro de campanhas (UTM)
              <input className="input" name="utm_filter" defaultValue={editing.utm_filter || ""} placeholder="Ex.: PF96PESSOAL, ITA" autoComplete="off" />
              <span className="note">Deixe vazio para aceitar todas as vendas que chegam a este dashboard. Se preencher, só ficam as vendas cuja campanha contenha um destes textos — as outras vão para o dashboard a que pertencem. Separe por vírgulas.</span>
            </label>
            <label>Contabilizar frete<YN name="count_shipping" value={!!editing.count_shipping} /></label>
            <label>Contabilizar juros<YN name="count_interest" value={!!editing.count_interest} /></label>
            <label>Cache da Meta<YN name="meta_cache" value={!!editing.meta_cache} />
              <span className="note">Habilitado: o painel abre mais rápido usando a última sincronização (atualiza a cada hora ou no botão Atualizar).</span></label>
            <button className="btn" style={{ justifyContent: "center" }}>Salvar Dashboard</button>
          </form>
        </>
      )}
    </>
  );
}
