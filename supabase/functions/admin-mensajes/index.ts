// Edge Function: admin-mensajes
// Devuelve todos los regalos/mensajes de todos los árboles,
// solo si la petición incluye la contraseña de administración.
const ADMIN_PASSWORD = "RegalosAdmin-2026!XR7";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Solo POST" }), {
      status: 405, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }

  let password = "";
  try {
    const body = await req.json();
    password = String(body?.password ?? "");
  } catch {
    return new Response(JSON.stringify({ error: "Cuerpo inválido" }), {
      status: 400, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }

  if (password !== ADMIN_PASSWORD) {
    // pequeña pausa para frenar intentos de fuerza bruta
    await new Promise((r) => setTimeout(r, 800));
    return new Response(JSON.stringify({ error: "Contraseña incorrecta" }), {
      status: 401, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const headers = {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
  };

  try {
    // Todos los mensajes (contenido completo), del más reciente al más viejo
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/arbol_deseos?select=id,arbol,nombre,mensaje,ornamento,created_at&order=created_at.desc&limit=1000`,
      { headers }
    );
    const mensajes = await res.json();

    // Árboles existentes con su nombre
    const resArboles = await fetch(
      `${SUPABASE_URL}/rest/v1/arboles?select=slug,nombre&order=creado_en.asc&limit=1000`,
      { headers }
    );
    const arboles = await resArboles.json();

    const porArbol: Record<string, number> = {};
    for (const m of mensajes) {
      porArbol[m.arbol] = (porArbol[m.arbol] || 0) + 1;
    }

    return new Response(
      JSON.stringify({ total: mensajes.length, porArbol, arboles, mensajes }),
      { headers: { ...CORS, "Content-Type": "application/json" } }
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
});
