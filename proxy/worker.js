/**
 * Cloudflare Worker di esempio per bypassare CORS su GitHub Pages.
 *
 * Deploy:
 *   1. wrangler init / crea un Worker
 *   2. Incolla questo codice
 *   3. Imposta il secret: wrangler secret put XAI_API_KEY
 *   4. In Impostazioni della pagina, metti proxyUrl = URL del Worker
 *
 * Se XAI_API_KEY è configurato come secret, il client può omettere la chiave
 * (Authorization opzionale). Altrimenti inoltra l'header Authorization del browser.
 */

const ALLOWED_ORIGIN = "*"; // restringi al tuo dominio Pages in produzione
const XAI_BASE = "https://api.x.ai";

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    const url = new URL(request.url);
    if (!url.pathname.startsWith("/v1/")) {
      return json({ error: "Use /v1/... paths matching the x.ai API" }, 404, request);
    }

    const target = XAI_BASE + url.pathname + url.search;
    const headers = new Headers();
    headers.set("Content-Type", "application/json");

    const incomingAuth = request.headers.get("Authorization");
    if (incomingAuth) {
      headers.set("Authorization", incomingAuth);
    } else if (env.XAI_API_KEY) {
      headers.set("Authorization", `Bearer ${env.XAI_API_KEY}`);
    } else {
      return json({ error: "Missing Authorization and XAI_API_KEY secret" }, 401, request);
    }

    const init = {
      method: request.method,
      headers,
    };

    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = await request.text();
    }

    const upstream = await fetch(target, init);
    const body = await upstream.text();

    return new Response(body, {
      status: upstream.status,
      headers: {
        ...Object.fromEntries(corsHeaders(request)),
        "Content-Type": upstream.headers.get("Content-Type") || "application/json",
      },
    });
  },
};

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "*";
  return new Headers({
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN === "*" ? "*" : origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
  });
}

function json(data, status, request) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...Object.fromEntries(corsHeaders(request)),
      "Content-Type": "application/json",
    },
  });
}
