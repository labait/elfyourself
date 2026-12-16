# Elf Yourself

Pagina **Vue 3 statica** (CDN, **senza build Node**) per GitHub Pages: carica una foto, la invia alle API video di [x.ai / Grok](https://docs.x.ai), e mostra il video natalizio generato.

## Cosa fa

1. Messaggio di saluto *Elf Yourself* a tema natalizio
2. Upload immagine: **drag & drop**, file dal disco, **fotocamera** su mobile
3. Chiamata a `POST /v1/videos/generations` con immagine (data URI) + prompt
4. **Polling** su `GET /v1/videos/{request_id}` finché lo status è `done`
5. Spinner natalizio durante l’attesa
6. Risultato video con **Scarica**, **Condividi**, **Rigenera**

## Avvio locale

Nessuna installazione npm. Apri con un server statico (necessario per alcuni browser con `file://`):

```bash
# Python
python3 -m http.server 8080

# oppure
npx --yes serve .
```

Poi apri `http://localhost:8080`.

1. Clicca **Impostazioni**
2. Incolla la tua `XAI_API_KEY` ([console x.ai](https://console.x.ai))
3. Carica una foto e premi **Trasforma in elfo**

## GitHub Pages

1. Crea un repo e pusha questi file nella root (o in `/docs`)
2. Settings → Pages → Source: branch `main` / cartella `/ (root)`
3. L’URL sarà `https://<user>.github.io/<repo>/`

### CORS

Le chiamate dirette dal browser a `https://api.x.ai` spesso falliscono per CORS. In quel caso:

1. Deploya il Worker in `proxy/worker.js` su Cloudflare
2. Imposta il secret `XAI_API_KEY`
3. Nelle Impostazioni della pagina, metti `proxyUrl` = URL del Worker (senza slash finale)

Il frontend chiamerà `proxyUrl/v1/videos/generations` e `proxyUrl/v1/videos/{id}`.

## File

| File | Ruolo |
|------|--------|
| `index.html` | Entry point |
| `app.js` | App Vue 3 (CDN) |
| `styles.css` | Tema natalizio |
| `config.js` | Default pubblici (senza segreti) |
| `config.example.js` | Template opzionale |
| `proxy/worker.js` | Proxy CORS di esempio |

## API usata

- Start: `POST https://api.x.ai/v1/videos/generations`
- Poll: `GET https://api.x.ai/v1/videos/{request_id}`
- Modelli: `grok-imagine-video-1.5-lite` (default) / `grok-imagine-video-1.5`
- Immagine: `{ "image": { "url": "data:image/jpeg;base64,..." } }`

Documentazione: [Image-to-video](https://docs.x.ai/docs/guides/video-generation) / [Videos REST](https://docs.x.ai/docs/api-reference).

## Sicurezza

Non committare API key reali. Preferisci il Worker con secret, oppure inserisci la chiave solo in locale dalle Impostazioni (resta in `localStorage` del browser).
