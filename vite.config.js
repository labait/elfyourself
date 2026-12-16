import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import { pollStatus, startGeneration } from "./netlify/functions/_xai.js";

function localApiPlugin() {
  return {
    name: "elfyourself-local-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || "/", "http://localhost");

        if (url.pathname === "/api/generate-video" && req.method === "POST") {
          try {
            const chunks = [];
            for await (const chunk of req) chunks.push(chunk);
            const raw = Buffer.concat(chunks).toString("utf8");
            const payload = JSON.parse(raw || "{}");
            const apiKey = process.env.XAI_API_KEY;

            if (!apiKey) {
              res.statusCode = 500;
              res.setHeader("Content-Type", "application/json");
              res.end(
                JSON.stringify({
                  error:
                    "XAI_API_KEY mancante. Crea un file .env con XAI_API_KEY=... (vedi .env.example).",
                })
              );
              return;
            }

            const result = await startGeneration(apiKey, payload);
            res.statusCode = result.status;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify(result.body));
          } catch (err) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: err.message || "Errore locale" }));
          }
          return;
        }

        if (url.pathname === "/api/video-status" && req.method === "GET") {
          try {
            const apiKey = process.env.XAI_API_KEY;
            if (!apiKey) {
              res.statusCode = 500;
              res.setHeader("Content-Type", "application/json");
              res.end(
                JSON.stringify({
                  error:
                    "XAI_API_KEY mancante. Crea un file .env con XAI_API_KEY=... (vedi .env.example).",
                })
              );
              return;
            }

            const result = await pollStatus(apiKey, url.searchParams.get("id"));
            res.statusCode = result.status;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify(result.body));
          } catch (err) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: err.message || "Errore locale" }));
          }
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  if (env.XAI_API_KEY) {
    process.env.XAI_API_KEY = env.XAI_API_KEY;
  }

  return {
    plugins: [vue(), tailwindcss(), localApiPlugin()],
  };
});
