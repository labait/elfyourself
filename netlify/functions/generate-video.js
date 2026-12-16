import { startGeneration } from "./_xai.js";

function netlifyJson(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
    body: JSON.stringify(body),
  };
}

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
      body: "",
    };
  }

  if (event.httpMethod !== "POST") {
    return netlifyJson(405, { error: "Method not allowed" });
  }

  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) {
    return netlifyJson(500, {
      error: "XAI_API_KEY non configurata. Impostala nelle Environment variables di Netlify.",
    });
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return netlifyJson(400, { error: "JSON non valido" });
  }

  try {
    const result = await startGeneration(apiKey, payload);
    return netlifyJson(result.status, result.body);
  } catch (err) {
    return netlifyJson(502, { error: err.message || "Errore di rete verso x.ai" });
  }
}
