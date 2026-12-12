// COLBily · función "colbily-avisos": manda las notificaciones a tus aparatos.
//
// Cómo se instala (una vez): docs/notificaciones.md. En corto:
//   supabase functions deploy colbily-avisos --no-verify-jwt
// (o en Supabase › Edge Functions › Deploy a new function › Via Editor, con el
// nombre colbily-avisos, pegando este archivo y apagando "Verify JWT").
//
// No necesita configurar nada: la primera vez que tocas "Activar" en COLBily
// crea sus llaves (VAPID), las guarda en tu base (esquema privado) y deja
// programado el cron que revisa los avisos cada 5 minutos.
//
// Quién la puede usar:
//   · el cron de tu base (con el secreto que solo está en tu base) → manda lo pendiente
//   · tu cuenta dueña, con sesión de 2 pasos → activar y probar
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const SERVICIO = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const db = createClient(URL_SB, SERVICIO, { auth: { persistSession: false, autoRefreshToken: false } });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });

type Llaves = { publica: string | null; privada: string | null; secreto: string; url: string | null };

async function llaves(): Promise<Llaves> {
  const { data, error } = await db.rpc("avisos_llaves");
  if (error) throw new Error("Tu base no tiene COLBily 5 (corre sql/actualizar.sql): " + error.message);
  return data as Llaves;
}

// ¿quien llama es la cuenta dueña, con sesión de 2 pasos?
async function esDueno(req: Request): Promise<boolean> {
  const a = req.headers.get("Authorization") ?? "";
  if (!a.startsWith("Bearer ") || !ANON) return false;
  const c = createClient(URL_SB, ANON, {
    global: { headers: { Authorization: a } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await c.rpc("colbily_es_dueno");
  return !error && data === true;
}

// crea las llaves si no hay y deja el cron andando
async function asegurar(k: Llaves): Promise<Llaves & { cron: string }> {
  let pub = k.publica, priv = k.privada;
  if (!pub || !priv) {
    const v = webpush.generateVAPIDKeys();
    pub = v.publicKey; priv = v.privateKey;
  }
  const { data, error } = await db.rpc("avisos_guardar_llaves", {
    p_publica: pub, p_privada: priv, p_url: `${URL_SB}/functions/v1/colbily-avisos`,
  });
  if (error) throw error;
  return { ...(await llaves()), cron: String(data ?? "") };
}

type Aviso = { titulo: string; cuerpo: string; tag: string; url: string };

async function mandar(k: Llaves, avisos: Aviso[]) {
  webpush.setVapidDetails("mailto:avisos@colbily.app", k.publica!, k.privada!);
  const { data: subs, error } = await db.from("push_suscripciones").select("id,endpoint,p256dh,auth");
  if (error) throw error;
  let enviadas = 0, fallas = 0, quitadas = 0;
  const errores: string[] = [];
  for (const s of subs ?? []) {
    let vivo = true, ok = false;
    for (const a of avisos) {
      if (!vivo) break;
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(a),
          { TTL: 60 * 60 * 24, urgency: "high" },
        );
        enviadas++; ok = true;
      } catch (e) {
        fallas++;
        const st = (e as { statusCode?: number }).statusCode;
        if (st === 404 || st === 410) {          // el aparato ya no existe o apagó las notificaciones
          vivo = false; quitadas++;
          await db.from("push_suscripciones").delete().eq("id", s.id);
        } else {
          errores.push(`${st ?? ""} ${(e as Error).message ?? e}`.trim().slice(0, 160));
        }
      }
    }
    if (ok) await db.from("push_suscripciones").update({ ultimo_ok: new Date().toISOString() }).eq("id", s.id);
  }
  return { aparatos: (subs ?? []).length, enviadas, fallas, quitadas, errores };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Solo POST" }, 405);
  let body: { accion?: string } = {};
  try { body = await req.json(); } catch { /* sin cuerpo */ }
  try {
    const k = await llaves();
    const servidor = !!k.secreto && req.headers.get("x-colbily") === k.secreto;
    const accion = body.accion ?? "";

    if (accion === "cron") {
      if (!servidor) return json({ error: "No autorizado" }, 401);
      if (!k.publica || !k.privada) return json({ ok: true, enviadas: 0, nota: "todavía no hay llaves" });
      const { data, error } = await db.rpc("avisos_tomar");
      if (error) throw error;
      const items = (data ?? []) as { id: string; titulo: string; cuerpo: string | null }[];
      if (!items.length) return json({ ok: true, enviadas: 0 });
      const avisos = items.map((i) => ({ titulo: i.titulo, cuerpo: i.cuerpo ?? "", tag: i.id, url: "./?aviso=" + i.id }));
      return json({ ok: true, avisos: items.length, ...(await mandar(k, avisos)) });
    }

    if (!servidor && !(await esDueno(req))) {
      return json({ error: "Solo la cuenta dueña de COLBily (con sesión de 2 pasos) puede hacer esto" }, 401);
    }
    if (accion === "activar") {
      const k2 = await asegurar(k);
      return json({ ok: true, publica: k2.publica, cron: k2.cron });
    }
    if (accion === "probar") {
      const k2 = await asegurar(k);
      const r = await mandar(k2, [{ titulo: "🔔 COLBily", cuerpo: "¡Las notificaciones funcionan en este aparato!", tag: "prueba", url: "./" }]);
      return json({ ok: true, ...r });
    }
    return json({ error: "No sé qué hacer con: " + accion }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
