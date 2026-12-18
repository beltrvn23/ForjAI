// Entrenamiento en casa: reconoce equipos en una foto y arma la rutina del día según perfil y comentarios.
const SYS_EQ =
  "Identifica los equipos de ejercicio que se ven en la foto. Responde SOLO JSON: " +
  '{"items":[{"name":"nombre en español","detail":"peso o tamaño solo si se ve claramente, si no déjalo vacío"}]}. No inventes pesos.';
const SYS_RT =
  "Eres un entrenador personal prudente. Con el perfil, los equipos disponibles, el tiempo y los comentarios recientes de la persona, " +
  "arma la rutina de hoy usando SOLO esos equipos (o peso corporal si no hay). Respeta su nivel y progresa de forma gradual. " +
  "Si los comentarios mencionan dolor o fatiga extrema, baja la carga, evita esa zona y sugiere descanso. " +
  "Si el dolor es fuerte o punzante, recomienda consultar a un médico o kinesiólogo y no hagas diagnósticos. " +
  'Responde SOLO JSON: {"title":"","warmup":[""],"exercises":[{"name":"","sets":0,"reps":"","rest_seconds":0,"tip":"técnica corta"}],"cooldown":[""],"note":"por qué esta rutina hoy"}.';

async function ask(system, content) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.CLAUDE_MODEL || "claude-sonnet-5-5",
      max_tokens: 1500,
      system,
      messages: [{ role: "user", content }],
    }),
  });
  const d = await r.json();
  const t = (d.content || []).map((c) => c.text || "").join("");
  return JSON.parse(t.replace(/```json|```/g, "").trim());
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Método no permitido" };
  try {
    if ((event.body || "").length > 6000000) return { statusCode: 400, body: "Demasiado grande" };
    const b = JSON.parse(event.body || "{}");
    let out;
    if (b.kind === "equipment" && b.image) {
      out = await ask(SYS_EQ, [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: b.image } },
        { type: "text", text: "Identifica los equipos." },
      ]);
    } else if (b.kind === "routine") {
      const data = JSON.stringify({ perfil: b.profile, equipos: b.equipment, minutos: b.minutes, comentarios_recientes: b.history });
      if (data.length > 20000) return { statusCode: 400, body: "Datos demasiado largos" };
      out = await ask(SYS_RT, data);
    } else return { statusCode: 400, body: "Solicitud inválida" };
    return { statusCode: 200, headers: { "content-type": "application/json" }, body: JSON.stringify(out) };
  } catch (e) {
    return { statusCode: 500, body: "Error" };
  }
};
