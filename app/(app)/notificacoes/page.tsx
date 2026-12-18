import { redirect } from "next/navigation";
import NoWs from "@/components/NoWs";
import { getContext } from "@/lib/session";
import { notifyOf } from "@/lib/integrations";
import { saveNotify, testNotify } from "./actions";
import AppMovel from "@/components/AppMovel";
import FormNotificacoes from "@/components/FormNotificacoes";

export default async function Notificacoes({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const ctx = await getContext();
  if (!ctx.ws) return <NoWs />;
  if (!ctx.canEdit) redirect("/dashboard");
  const ws = ctx.ws;
  const n = notifyOf(ws);
  const msg = sp.m ? decodeURIComponent(sp.m) : null;

  return (
    <>
      {msg && <div className={"flash" + (msg.startsWith("e:") ? " e" : "")}>{msg.slice(msg.indexOf(":") + 1)}</div>}
      <div style={{ marginBottom: 14 }}><AppMovel /></div>

      <FormNotificacoes
        wsId={ws.id}
        nome={ws.name}
        moeda={ws.currency || "EUR"}
        inicial={{
          pending: n.pending, approved: n.approved, value: n.value,
          product: n.product, campaign: n.campaign, dashname: n.dashname,
          hours: n.hours || [], style: n.style
        }}
        acao={saveNotify}
      />

      <form action={testNotify} style={{ marginTop: 10 }}>
        <input type="hidden" name="ws" value={ws.id} />
        <button className="btn btn-ghost btn-sm">Enviar resumo de teste agora</button>
      </form>
    </>
  );
}
