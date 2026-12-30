import Link from "next/link";
import { redirect } from "next/navigation";
import NoWs from "@/components/NoWs";
import { getContext } from "@/lib/session";
import { admin } from "@/lib/supabase/admin";
import { appUrl } from "@/lib/appurl";
import CopyBox from "@/components/CopyBox";
import UtmBuilder from "@/components/UtmBuilder";
import Icon from "@/components/Icon";
import ConfirmButton from "@/components/ConfirmButton";
import { saveSettings, testCapi, testMeta, rotateToken, saveAccounts, disconnectMeta, createConnectLink, gerarTokenMcp, apagarTokenMcp } from "./actions";
import { appCreds, listAdAccounts } from "@/lib/metaoauth";
import SaveButton from "@/components/SaveButton";

const META_PARAMS = "utm_source=FB&utm_campaign={{campaign.name}}|{{campaign.id}}&utm_medium={{adset.name}}|{{adset.id}}&utm_content={{ad.name}}|{{ad.id}}&utm_term={{placement}}";
const TABS: [string, string, string][] = [["anuncios", "Anúncios", "meta"], ["webhooks", "Webhooks", "plug"], ["utms", "UTMs", "utm"], ["pixel", "Pixel", "events"], ["testes", "Testes", "play"]];

function Secret({ name, label, set, hint }: { name: string; label: string; set: boolean; hint?: string }) {
  return (
    <label>{label} {set ? <span className="ok">• definido</span> : <span className="mut">• vazio</span>}
      <input className="input" name={name} type="password" placeholder={set ? "deixe vazio para manter" : "cole aqui"} autoComplete="new-password" data-1p-ignore data-lpignore="true" />
      {set && <span className="note"><input type="checkbox" name={`clear_${name}`} /> excluir</span>}
      {hint && <span className="note">{hint}</span>}
    </label>
  );
}

export default async function Integracoes({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const ctx = await getContext();
  if (!ctx.ws) return <NoWs />;
  if (!ctx.canEdit) redirect("/dashboard");
  const ws = ctx.ws;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab : "anuncios";
  const app = await appUrl();
  const msg = sp.m ? decodeURIComponent(sp.m) : null;
  const H = <><input type="hidden" name="ws" value={ws.id} /><input type="hidden" name="tab" value={tab} /></>;
  const accounts = String(ws.meta_ad_account_ids || "").split(",").map((x) => x.trim()).filter(Boolean);
  const steps = [!!ws.meta_access_token && accounts.length > 0, true, !!ws.pixel_id];
  void steps;
  const db = admin();
  const { id: appId } = await appCreds();
  const linked = !!ws.meta_access_token;
  const expDays = ws.meta_token_expires_at ? Math.round((new Date(ws.meta_token_expires_at).getTime() - Date.now()) / 864e5) : null;
  let adAccounts: any[] | null = null, accErr: string | null = null;
  // escolhendo as contas, ou só mostrando as que já estão ligadas
  const escolhendo = linked && (sp.pick || !accounts.length);
  if (tab === "anuncios" && linked) {
    // a lista vem do Meta nos dois casos: para escolher, e para mostrar o NOME
    // de cada conta já ligada em vez do número cru.
    try { adAccounts = await listAdAccounts(ws.meta_access_token); }
    catch (e: any) { if (escolhendo) accErr = e?.message || "Não foi possível ler as contas de anúncio"; }
  }
  const nomeDaConta = (id: string) => (adAccounts || []).find((a: any) => a.id === id || a.id === `act_${id}` || a.id.replace("act_", "") === id.replace("act_", ""));
  const logs = tab === "testes" || tab === "webhooks" ? (await db.from("webhook_logs").select("*").eq("workspace_id", ws.id).order("created_at", { ascending: false }).limit(15)).data || [] : [];
  const clicks = tab === "testes" ? (await db.from("clicks").select("id,utm_source,utm_campaign,landing_url,created_at").eq("workspace_id", ws.id).order("created_at", { ascending: false }).limit(8)).data || [] : [];
  const when = (d: string) => new Date(d).toLocaleString("pt-BR", { timeZone: ws.timezone, dateStyle: "short", timeStyle: "short" });

  return (
    <>
      {msg && <div className={"flash" + (msg.startsWith("e:") ? " e" : "")}>{msg.slice(msg.indexOf(":") + 1)}</div>}
      <div className="card" style={{ padding: "12px 16px", marginBottom: 14 }}>
        <b>{steps.every(Boolean) ? "Configuração COMPLETA!" : "Configuração em falta"}</b>
        <div className="note">{steps[0] ? "✓ Meta Ads conectado" : "• Conecte o Meta Ads"} · {"✓ Webhooks prontos a usar"} · {steps[2] ? "✓ Pixel configurado" : "• Pixel por configurar (opcional)"}</div>
      </div>
      <div className="subtabs">
        {TABS.map(([k, l, ic]) => <Link key={k} href={`/integracoes?tab=${k}`} className={k === tab ? "on" : ""}><Icon name={ic} size={16} />{l}</Link>)}
      </div>

      {tab === "anuncios" && sp.link && (
        <div className="card form" style={{ marginBottom: 14, borderColor: "#3a3270" }}>
          <h2>Link para conectar em outro navegador</h2>
          <p className="note">Copie e abra este link <b>no navegador multilogin</b>, no perfil que tem a conta de anúncio. Lá entra no Facebook e autoriza. Depois volte aqui e atualize a página.</p>
          <CopyBox label="Válido durante 1 hora e só pode ser usado uma vez" value={`${app}/ligar/${sp.link}`} />
        </div>
      )}

      {tab === "anuncios" && (
        <div className="grid g-adv">
          <div className="card form">
            <div className="card-h"><h2><span style={{ display: "inline-flex", verticalAlign: "-3px", marginRight: 6 }}><Icon name="meta" /></span>Conta do Facebook</h2>
              <span className={"badge " + (accErr ? "b-refunded" : linked ? "b-approved" : "b-pending")}>{accErr ? "Com erro" : linked ? "Ligada" : "Não conectada"}</span></div>
            {!linked ? (
              <>
                <p className="note">Clique no botão, entre com o seu Facebook e escolha as contas de anúncio. Não precisa de copiar nenhum token.</p>
                {appId
                  ? <div className="grid" style={{ gap: 8 }}>
                      <a className="btn btn-fb" href={`/api/meta/login?ws=${ws.id}`}><Icon name="meta" size={18} />Conectar com Facebook</a>
                      <form action={createConnectLink}>{H}<button className="btn btn-ghost" style={{ width: "100%", justifyContent: "center" }}><Icon name="copy" size={15} />Copiar link para navegador multilogin</button></form>
                      <span className="note">Use o link quando a conta de anúncio estiver em outro navegador (multilogin / anti-detect) ou for de um colaborador.</span>
                    </div>
                  : !ctx.isAdmin
                    ? <div className="flash e">O administrador ainda não ativou a conexão com o Facebook.</div>
                    : <div className="flash">O botão de um clique precisa de uma App do Facebook, configurada em <Link className="pos" href="/avancado#appfb">Avançado</Link>. Enquanto não a tiver, use o <b>token do Business Manager</b> aqui em baixo — funciona igual e não caduca.</div>}
              </>
            ) : (
              <>
                <div className="int-row">
                  <div><b>{ws.meta_account_name || "Conta conectada"}</b>
                    <div className="note">{expDays === null ? "Acesso sem prazo" : expDays > 7 ? `O acesso renova em ${expDays} dias` : expDays > 0 ? `⚠️ O acesso termina em ${expDays} dia(s) — ligue outra vez` : "⚠️ O acesso expirou — ligue outra vez"}</div></div>
                  <div className="dash-act">
                    {appId && <>
                      <a className="btn btn-ghost btn-sm" href={`/api/meta/login?ws=${ws.id}`}>Conectar novamente</a>
                      <form action={createConnectLink}>{H}<button className="btn btn-ghost btn-sm">Link p/ multilogin</button></form>
                    </>}
                    <form action={disconnectMeta}>{H}<ConfirmButton className="btn btn-ghost btn-sm" msg="Desconectar o Facebook deste dashboard? As campanhas vão parar de atualizar.">Desligar</ConfirmButton></form>
                  </div>
                </div>
                {expDays !== null && expDays <= 7 && appId && <div className="flash e">Clique em “Conectar novamente” para renovar o acesso por mais 60 dias.</div>}
                {!appId && <p className="note">Ligada por token do Business Manager. O botão de login e o link para multilogin só aparecem depois de haver uma App do Facebook configurada em <Link className="pos" href="/avancado#appfb">Avançado</Link>.</p>}
              </>
            )}
            {ctx.isAdmin && (() => {
              const tokenForm = (
                <form action={saveSettings} className="form" style={{ marginTop: 8 }}>
                  {H}
                  <Secret name="meta_access_token" label="Token de acesso" set={linked}
                    hint="Business Manager → Configurações → Usuários do sistema → escolha ou crie um usuário → Gerar novo token → escolha uma app → marque ads_read e ads_management." />
                  <label>Contas de anúncio (IDs) <span className="note">— pode deixar vazio: depois de salvar, aparece a lista para escolher</span>
                    <input className="input" name="meta_ad_account_ids" defaultValue={ws.meta_ad_account_ids || ""} placeholder="act_123456789, act_987654321" autoComplete="off" data-1p-ignore data-lpignore="true" /></label>
                  <div><SaveButton>Salvar token</SaveButton></div>
                </form>
              );
              return appId
                ? <details style={{ marginTop: 6 }}><summary className="note">Avançado: usar um token colado à mão</summary>{tokenForm}</details>
                : <div style={{ marginTop: 10, borderTop: "1px solid var(--line)", paddingTop: 12 }}>
                    <h2 style={{ fontSize: 14, margin: "0 0 2px" }}>Token do Business Manager</h2>
                    <p className="note">Não precisa de criar app nem de confirmar telefone. O token do “usuário do sistema” não caduca, e serve para cada Business Manager que tiver.</p>
                    {tokenForm}
                  </div>;
            })()}
          </div>

          <div className="card">
            <div className="card-h"><h2>Contas de Anúncio</h2>
              {linked && !sp.pick && <Link className="btn btn-ghost btn-sm" href="/integracoes?tab=anuncios&pick=1">Alterar</Link>}</div>
            {!linked ? <p className="mut">Conecte sua conta do Facebook para ver aqui as contas de anúncio.</p> : accErr ? (
              <div className="flash e"><b>O Facebook recusou o pedido:</b> {accErr}<div className="note" style={{ marginTop: 6 }}>O token está salvo mas não dá acesso aos dados. Gere um token novo em outro Business Manager, ou clique em “Desligar”.</div></div>
            ) : escolhendo && adAccounts ? (
              <form action={saveAccounts} className="form">
                {H}
                <p className="note">Escolha as contas que este dashboard vai acompanhar.</p>
                <div className="list" style={{ maxHeight: 320, overflowY: "auto" }}>
                  {adAccounts.map((a: any) => (
                    <label key={a.id} className="radio-card">
                      <input type="checkbox" name="acc" value={a.id} defaultChecked={accounts.includes(a.id)} />
                      <div><b>{a.name}</b><div className="note">{a.id.replace("act_", "")} · {a.currency}{a.business ? ` · ${a.business}` : ""}{a.active ? "" : " · inativa"}</div></div>
                    </label>
                  ))}
                  {!adAccounts.length && <p className="mut">Esta conta do Facebook não tem contas de anúncio.</p>}
                </div>
                <SaveButton aguarde="Sincronizando…">Salvar e sincronizar</SaveButton>
              </form>
            ) : (
              <>
                <div className="list" style={{ marginTop: 10 }}>
                  {accounts.map((a) => {
                    const c = nomeDaConta(a);
                    return (
                      <div key={a} className="int-row">
                        <span>
                          <b>{c?.name || `Conta ${a.replace("act_", "")}`}</b>
                          <div className="note">{a.replace("act_", "")}{c?.currency ? ` · ${c.currency}` : ""}{c?.business ? ` · ${c.business}` : ""}</div>
                        </span>
                        <span className="ok">ativa</span>
                      </div>
                    );
                  })}
                </div>
                <form action={testMeta} style={{ marginTop: 12 }}>{H}<input type="hidden" name="days" value="30" /><button className="btn btn-ghost btn-sm">Sincronizar agora (últimos 30 dias)</button></form>
                {ws.meta_last_sync_at && <p className="note" style={{ marginTop: 8 }}>Última sincronização: {when(ws.meta_last_sync_at)}</p>}
              </>
            )}
          </div>
        </div>
      )}

      {tab === "webhooks" && (
        <div className="grid g-adv">
          <div className="card form" style={{ gridColumn: "1/-1", borderColor: "#3a3270" }}>
            <div className="card-h">
              <h2>Integração com o Claude (MCP)</h2>
              {ws.mcp_token && ctx.canEdit && (
                <form action={apagarTokenMcp}>
                  <input type="hidden" name="ws" value={ws.id} />
                  <ConfirmButton className="btn btn-ghost btn-sm" msg="Apagar o token? O Claude deixa de enxergar este dashboard.">Apagar token</ConfirmButton>
                </form>
              )}
            </div>
            <p className="note">
              Ligue o UtmCai ao Claude e pergunte pelas vendas do dia, peça a lista de campanhas por lucro,
              pause uma campanha ou mude um orçamento — por conversa, sem abrir o painel.
            </p>
            {!ws.mcp_token ? (
              ctx.canEdit ? (
                <form action={gerarTokenMcp}>
                  <input type="hidden" name="ws" value={ws.id} />
                  <SaveButton className="btn btn-sm" aguarde="Gerando…">Gerar token do Claude</SaveButton>
                </form>
              ) : <p className="note">Peça a um gestor para gerar o token.</p>
            ) : (
              <>
                <CopyBox label="Cole isto no Claude, em Configurações → Conectores → Adicionar conector personalizado" value={`${app}/api/mcp/${ws.mcp_token}`} />
                <p className="note">
                  Trate este endereço como senha: quem o tiver enxerga as suas vendas e pode mexer nas suas campanhas.
                  Se vazar, apague o token e gere outro.
                </p>
                <div className="note" style={{ marginTop: 10 }}>
                  <b>O que o Claude passa a poder fazer:</b>
                  <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                    <li>Ler o resumo do período — faturamento, gasto, lucro, ROAS, vendas novas e renovações</li>
                    <li>Listar campanhas, conjuntos ou anúncios por lucro</li>
                    <li>Ver as últimas vendas que entraram</li>
                    <li>Pausar e reativar campanhas</li>
                    <li>Mudar orçamento diário</li>
                  </ul>
                </div>
              </>
            )}
          </div>

          <div className="card form">
            <h2>Webhooks</h2>
            <p className="note">Cole estas URLs na plataforma de venda para o UtmCai receber cada venda.</p>
            <CopyBox label="Stripe — Developers → Webhooks. Eventos: checkout.session.completed, checkout.session.async_payment_succeeded, charge.refunded, charge.dispute.created" value={`${app}/api/webhook/stripe/${ws.webhook_token}`} />
            <CopyBox label="KashPay — painel → Webhooks / Integrações → URL de postback" value={`${app}/api/webhook/kashpay/${ws.webhook_token}`} />
            <CopyBox label="Genérico — qualquer checkout que envie JSON" value={`${app}/api/webhook/generic/${ws.webhook_token}`} />
            <form action={rotateToken}>{H}<button className="btn btn-ghost btn-sm">Gerar novo token de webhook</button></form>
          </div>
          <form action={saveSettings} className="card form">
            {H}
            <h2>Credenciais de API</h2>
            <Secret name="stripe_webhook_secret" label="Stripe — Signing secret do webhook (whsec_...)" set={!!ws.stripe_webhook_secret} hint="Aparece na página do webhook no Stripe, em “Signing secret”." />
            <label>Mapeamento de campos (KashPay / genérico) <span className="note">— deixe vazio para detecção automática</span>
              <textarea className="input" autoComplete="off" name="generic_mapping" defaultValue={ws.generic_mapping ? JSON.stringify(ws.generic_mapping, null, 2) : ""}
                placeholder={`{"external_id":"data.id","status":"data.status","amount":"data.amount","amount_divisor":100}`} /></label>
            <div><SaveButton>Salvar</SaveButton></div>
          </form>
          <div className="card" style={{ gridColumn: "1/-1" }}>
            <h2>Últimos webhooks recebidos</h2>
            <Logs logs={logs} when={when} />
          </div>
        </div>
      )}

      {tab === "utms" && (
        <div className="grid g-adv">
          <div className="card form">
            <h2>Códigos</h2>
            <CopyBox label="Código de UTMs do Facebook — Gestor de Anúncios → anúncio → Rastreamento → Parâmetros de URL" value={META_PARAMS} />
            <h2 style={{ marginTop: 10 }}>Scripts</h2>
            <CopyBox label="Script de UTMs — cole no <head> de todas as páginas (pré-sell, vendas, upsell)" value={`<script src="${app}/utmcai.js" data-ws="${ws.public_key}" async></script>`} />
            <p className="note">O script salva as UTMs do anúncio e passa-as para o link do checkout (Stripe, KashPay ou outro). Para testar, abra a sua página com <code>?utm_debug=1</code>.</p>
          </div>
          <div className="card">
            <h2>Gerar UTMs orgânicas</h2>
            <p className="note" style={{ marginBottom: 10 }}>Configure UTMs para o seu tráfego orgânico (bio, stories, e-mail, WhatsApp).</p>
            <UtmBuilder />
          </div>
        </div>
      )}

      {tab === "pixel" && (
        <form action={saveSettings} className="card form" style={{ maxWidth: 720 }}>
          {H}
          <h2>Pixel / API de Conversões</h2>
          <p className="note">Com o Pixel conectado, o UtmCai envia cada venda aprovada ao Meta pela API de Conversões, para melhorar a otimização das campanhas.</p>
          <div className="row2">
            <label>Pixel ID<input className="input" autoComplete="off" data-1p-ignore data-lpignore="true" name="pixel_id" defaultValue={ws.pixel_id || ""} /></label>
            <label>Test Event Code (opcional)<input className="input" autoComplete="off" data-1p-ignore data-lpignore="true" name="capi_test_event_code" defaultValue={ws.capi_test_event_code || ""} placeholder="TEST1234 — exclua depois de testar" /></label>
          </div>
          <Secret name="capi_token" label="Token da API de Conversões" set={!!ws.capi_token} hint="Gerenciador de Eventos → Pixel → Configurações → Gerar token de acesso." />
          <p className="note warn">Se o checkout também envia Purchase pelo Pixel dele, deixe só um dos dois a enviar, para não contar a venda duas vezes.</p>
          <div><SaveButton>Salvar</SaveButton></div>
        </form>
      )}

      {tab === "testes" && (
        <div className="grid g-adv">
          <div className="card form">
            <h2>Testes</h2>
            <div className="int-row"><div><b>Script nas páginas</b><div className="note">Abra a sua página com ?utm_debug=1 — deve aparecer um aviso do UtmCai. Os cliques aparecem ao lado.</div></div></div>
            <form action={testMeta} className="int-row">{H}<input type="hidden" name="days" value="30" /><div><b>Meta Ads</b><div className="note">Puxa o gasto e as campanhas dos últimos 30 dias.</div></div><button className="btn btn-ghost btn-sm">Testar</button></form>
            <form action={testCapi} className="int-row">{H}<div><b>Pixel / CAPI</b><div className="note">Envia um Purchase de teste (precisa do Test Event Code).</div></div><button className="btn btn-ghost btn-sm">Testar</button></form>
          </div>
          <div className="card">
            <h2>Últimos cliques registados pelo script</h2>
            {!clicks.length && <p className="mut">Nenhum clique ainda.</p>}
            {clicks.map((c: any) => (
              <div key={c.id} className="toggle-row"><span>{when(c.created_at)} · <b>{c.utm_source || "sem UTM"}</b> {c.utm_campaign ? "· " + String(c.utm_campaign).split("|")[0] : ""}</span><span className="note" style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.landing_url}</span></div>
            ))}
          </div>
          <div className="card" style={{ gridColumn: "1/-1" }}>
            <h2>Últimos webhooks recebidos</h2>
            <Logs logs={logs} when={when} />
          </div>
        </div>
      )}
    </>
  );
}

function Logs({ logs, when }: { logs: any[]; when: (d: string) => string }) {
  if (!logs.length) return <p className="mut">Nenhum webhook ainda.</p>;
  return (
    <>
      {logs.map((l: any) => (
        <details key={l.id} style={{ borderBottom: "1px solid var(--line)", padding: "8px 0" }}>
          <summary>
            <span className="mut">{when(l.created_at)}</span> · <b>{l.provider}</b> ·{" "}
            <span className={String(l.result).startsWith("erro") ? "err" : String(l.result).includes("sem UTM") ? "warn" : "ok"}>{l.result}</span>
          </summary>
          <pre>{JSON.stringify(l.payload, null, 2)}</pre>
        </details>
      ))}
    </>
  );
}
