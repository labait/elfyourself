(() => {
  const { createApp, ref, computed, onMounted, onBeforeUnmount } = Vue;

  const DEFAULT_PROMPT =
    "Transform this person into a cheerful Christmas elf dancing joyfully in a cozy snowy workshop. Green elf hat with a gold bell, striped red-and-green outfit, warm fairy lights, soft snowfall, playful festive motion, cinematic holiday look.";

  const STORAGE_KEY = "elfyourself_settings";

  const loadSettings = () => {
    const defaults = {
      apiKey: (window.ELF_CONFIG && window.ELF_CONFIG.apiKey) || "",
      proxyUrl: (window.ELF_CONFIG && window.ELF_CONFIG.proxyUrl) || "",
      model: (window.ELF_CONFIG && window.ELF_CONFIG.model) || "grok-imagine-video-1.5-lite",
      duration: (window.ELF_CONFIG && window.ELF_CONFIG.duration) || 8,
      resolution: (window.ELF_CONFIG && window.ELF_CONFIG.resolution) || "720p",
      prompt: (window.ELF_CONFIG && window.ELF_CONFIG.prompt) || DEFAULT_PROMPT,
      pollIntervalMs: (window.ELF_CONFIG && window.ELF_CONFIG.pollIntervalMs) || 4000,
      pollTimeoutMs: (window.ELF_CONFIG && window.ELF_CONFIG.pollTimeoutMs) || 300000,
    };

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      return { ...defaults, ...JSON.parse(raw) };
    } catch {
      return defaults;
    }
  };

  const fileToDataUrl = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Impossibile leggere il file."));
      reader.readAsDataURL(file);
    });

  const compressImage = (dataUrl, maxSide = 1280, quality = 0.86) =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Immagine non valida."));
      img.src = dataUrl;
    });

  createApp({
    setup() {
      const step = ref("welcome"); // welcome | preview | loading | result
      const showSettings = ref(false);
      const settings = ref(loadSettings());
      const dragOver = ref(false);
      const imageDataUrl = ref("");
      const imageName = ref("");
      const videoUrl = ref("");
      const requestId = ref("");
      const error = ref("");
      const statusText = ref("Preparazione della magia natalizia");
      const snowflakes = ref([]);

      let pollTimer = null;
      let abortPoll = false;

      const fileInput = ref(null);
      const cameraInput = ref(null);

      const hasProxy = computed(() => Boolean((settings.value.proxyUrl || "").trim()));
      const hasApiKey = computed(() => Boolean(settings.value.apiKey && settings.value.apiKey.trim()));
      const canGenerate = computed(() => hasApiKey.value || hasProxy.value);

      const apiBase = computed(() => {
        const proxy = (settings.value.proxyUrl || "").trim().replace(/\/$/, "");
        return proxy || "https://api.x.ai";
      });

      const saveSettings = () => {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            apiKey: settings.value.apiKey,
            proxyUrl: settings.value.proxyUrl,
            model: settings.value.model,
            duration: Number(settings.value.duration) || 8,
            resolution: settings.value.resolution,
            prompt: settings.value.prompt,
            pollIntervalMs: Number(settings.value.pollIntervalMs) || 4000,
            pollTimeoutMs: Number(settings.value.pollTimeoutMs) || 300000,
          })
        );
        showSettings.value = false;
      };

      const clearPoll = () => {
        abortPoll = true;
        if (pollTimer) {
          clearTimeout(pollTimer);
          pollTimer = null;
        }
      };

      const authHeaders = () => {
        const headers = { "Content-Type": "application/json" };
        if (hasApiKey.value) {
          headers.Authorization = `Bearer ${settings.value.apiKey.trim()}`;
        }
        return headers;
      };

      const parseError = async (response) => {
        try {
          const data = await response.json();
          return (
            data.error?.message ||
            data.message ||
            data.error ||
            `Errore API (${response.status})`
          );
        } catch {
          return `Errore API (${response.status})`;
        }
      };

      const startGeneration = async () => {
        error.value = "";
        if (!canGenerate.value) {
          error.value =
            "Inserisci la XAI_API_KEY oppure un proxyUrl (Worker con secret) nelle Impostazioni.";
          showSettings.value = true;
          return;
        }
        if (!imageDataUrl.value) {
          error.value = "Carica prima un'immagine.";
          return;
        }

        clearPoll();
        abortPoll = false;
        step.value = "loading";
        videoUrl.value = "";
        requestId.value = "";
        statusText.value = "Invio dell'immagine agli elfi di Grok";

        try {
          const body = {
            model: settings.value.model,
            prompt: settings.value.prompt || DEFAULT_PROMPT,
            image: { url: imageDataUrl.value },
            duration: Number(settings.value.duration) || 8,
            resolution: settings.value.resolution || "720p",
          };

          const startRes = await fetch(`${apiBase.value}/v1/videos/generations`, {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify(body),
          });

          if (!startRes.ok) {
            throw new Error(await parseError(startRes));
          }

          const startData = await startRes.json();

          // Support both async (request_id) and eventual sync-style responses
          if (startData.video?.url) {
            videoUrl.value = startData.video.url;
            step.value = "result";
            return;
          }

          const id = startData.request_id || startData.id || startData.job_id;
          if (!id) {
            throw new Error(
              "La risposta API non contiene né un video né un request_id. Controlla modello e chiave."
            );
          }

          requestId.value = id;
          statusText.value = "Gli elfi stanno animando la tua foto";
          await pollUntilDone(id);
        } catch (err) {
          const message = err && err.message ? err.message : String(err);
          if (/Failed to fetch|NetworkError|CORS/i.test(message)) {
            error.value =
              "Chiamata bloccata dal browser (CORS/rete). Imposta un proxyUrl nelle impostazioni (es. Cloudflare Worker) che inoltri le richieste a api.x.ai, oppure apri la pagina da un contesto che non blocchi le chiamate.";
          } else {
            error.value = message;
          }
          step.value = imageDataUrl.value ? "preview" : "welcome";
        }
      };

      const pollUntilDone = (id) =>
        new Promise((resolve, reject) => {
          const startedAt = Date.now();
          const interval = Number(settings.value.pollIntervalMs) || 4000;
          const timeout = Number(settings.value.pollTimeoutMs) || 300000;

          const tick = async () => {
            if (abortPoll) {
              reject(new Error("Generazione annullata."));
              return;
            }

            if (Date.now() - startedAt > timeout) {
              reject(new Error("Timeout: la generazione sta impiegando troppo. Riprova."));
              return;
            }

            try {
              const pollHeaders = {};
              if (hasApiKey.value) {
                pollHeaders.Authorization = `Bearer ${settings.value.apiKey.trim()}`;
              }
              const res = await fetch(`${apiBase.value}/v1/videos/${encodeURIComponent(id)}`, {
                method: "GET",
                headers: pollHeaders,
              });

              if (!res.ok) {
                throw new Error(await parseError(res));
              }

              const data = await res.json();
              const status = (data.status || "").toLowerCase();

              if (status === "done" || status === "completed" || status === "succeeded") {
                const url = data.video?.url || data.url || data.result?.url;
                if (!url) {
                  reject(new Error("Generazione completata ma senza URL video."));
                  return;
                }
                videoUrl.value = url;
                step.value = "result";
                resolve(url);
                return;
              }

              if (status === "failed" || status === "error" || status === "cancelled") {
                reject(
                  new Error(
                    data.error?.message || data.message || "La generazione video è fallita."
                  )
                );
                return;
              }

              const elapsedSec = Math.round((Date.now() - startedAt) / 1000);
              statusText.value = `Magia in corso · ${elapsedSec}s · stato: ${status || "pending"}`;
              pollTimer = setTimeout(tick, interval);
            } catch (err) {
              reject(err);
            }
          };

          tick();
        });

      const acceptFile = async (file) => {
        error.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/")) {
          error.value = "Seleziona un file immagine (JPG, PNG, WEBP…).";
          return;
        }
        if (file.size > 15 * 1024 * 1024) {
          error.value = "Immagine troppo grande (max 15 MB).";
          return;
        }

        try {
          const raw = await fileToDataUrl(file);
          imageDataUrl.value = await compressImage(raw);
          imageName.value = file.name || "foto.jpg";
          videoUrl.value = "";
          step.value = "preview";
        } catch (err) {
          error.value = err.message || "Errore nel caricamento dell'immagine.";
        }
      };

      const onFileChange = (event) => {
        const file = event.target.files && event.target.files[0];
        acceptFile(file);
        event.target.value = "";
      };

      const onDrop = (event) => {
        event.preventDefault();
        dragOver.value = false;
        const file = event.dataTransfer.files && event.dataTransfer.files[0];
        acceptFile(file);
      };

      const onDragOver = (event) => {
        event.preventDefault();
        dragOver.value = true;
      };

      const onDragLeave = () => {
        dragOver.value = false;
      };

      const openFilePicker = () => {
        if (fileInput.value) fileInput.value.click();
      };

      const openCamera = () => {
        if (cameraInput.value) cameraInput.value.click();
      };

      const resetToUpload = () => {
        clearPoll();
        error.value = "";
        videoUrl.value = "";
        requestId.value = "";
        step.value = imageDataUrl.value ? "preview" : "welcome";
      };

      const newPhoto = () => {
        clearPoll();
        imageDataUrl.value = "";
        imageName.value = "";
        videoUrl.value = "";
        requestId.value = "";
        error.value = "";
        step.value = "welcome";
      };

      const downloadVideo = async () => {
        if (!videoUrl.value) return;
        try {
          const res = await fetch(videoUrl.value);
          const blob = await res.blob();
          const objectUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = objectUrl;
          a.download = `elf-yourself-${Date.now()}.mp4`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(objectUrl);
        } catch {
          window.open(videoUrl.value, "_blank", "noopener,noreferrer");
        }
      };

      const shareVideo = async () => {
        if (!videoUrl.value) return;
        const shareData = {
          title: "Elf Yourself",
          text: "Guarda il mio video Elf Yourself natalizio!",
          url: videoUrl.value,
        };

        try {
          if (navigator.share) {
            if (navigator.canShare) {
              const res = await fetch(videoUrl.value);
              const blob = await res.blob();
              const file = new File([blob], "elf-yourself.mp4", { type: blob.type || "video/mp4" });
              if (navigator.canShare({ files: [file] })) {
                await navigator.share({ ...shareData, files: [file] });
                return;
              }
            }
            await navigator.share(shareData);
            return;
          }
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }

        try {
          await navigator.clipboard.writeText(videoUrl.value);
          statusText.value = "Link video copiato negli appunti";
          error.value = "";
          alert("Link del video copiato negli appunti.");
        } catch {
          window.open(videoUrl.value, "_blank", "noopener,noreferrer");
        }
      };

      const buildSnow = () => {
        const flakes = [];
        for (let i = 0; i < 48; i += 1) {
          flakes.push({
            id: i,
            left: `${Math.random() * 100}%`,
            size: `${3 + Math.random() * 5}px`,
            duration: `${8 + Math.random() * 14}s`,
            delay: `${-Math.random() * 16}s`,
            opacity: 0.35 + Math.random() * 0.55,
          });
        }
        snowflakes.value = flakes;
      };

      onMounted(() => {
        buildSnow();
      });

      onBeforeUnmount(() => {
        clearPoll();
      });

      return {
        step,
        showSettings,
        settings,
        dragOver,
        imageDataUrl,
        imageName,
        videoUrl,
        requestId,
        error,
        statusText,
        snowflakes,
        fileInput,
        cameraInput,
        hasApiKey,
        canGenerate,
        saveSettings,
        startGeneration,
        onFileChange,
        onDrop,
        onDragOver,
        onDragLeave,
        openFilePicker,
        openCamera,
        resetToUpload,
        newPhoto,
        downloadVideo,
        shareVideo,
      };
    },
    template: `
      <div class="scene" aria-hidden="true">
        <div
          v-for="flake in snowflakes"
          :key="flake.id"
          class="snowflake"
          :style="{
            left: flake.left,
            width: flake.size,
            height: flake.size,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
            opacity: flake.opacity
          }"
        ></div>
        <div class="scene__trees"></div>
      </div>

      <button class="settings-toggle" type="button" @click="showSettings = !showSettings">
        Impostazioni
      </button>

      <main class="shell">
        <header class="hero">
          <h1 class="brand">
            <span class="brand__elf">Natale · Magia · Tu</span>
            Elf Yourself
          </h1>
          <p class="tagline">Diventa un elfo. <span>Una foto basta.</span></p>
          <p class="greeting">
            Benvenuto nella bottega degli elfi: carica un ritratto e lascia che Grok lo animi in un video natalizio.
          </p>
        </header>

        <section v-if="showSettings" class="settings">
          <h2>Configurazione x.ai</h2>
          <p>
            La chiave resta solo nel tuo browser (localStorage). Su GitHub Pages le chiamate dirette a api.x.ai
            possono essere bloccate da CORS: in quel caso usa un piccolo proxy (es. Cloudflare Worker).
          </p>
          <div class="field">
            <label for="apiKey">XAI API Key</label>
            <input id="apiKey" v-model="settings.apiKey" type="password" autocomplete="off" placeholder="xai-..." />
          </div>
          <div class="field">
            <label for="proxyUrl">Proxy URL (opzionale)</label>
            <input id="proxyUrl" v-model="settings.proxyUrl" type="url" placeholder="https://tuo-worker.example.com" />
          </div>
          <div class="field">
            <label for="model">Modello</label>
            <select id="model" v-model="settings.model">
              <option value="grok-imagine-video-1.5-lite">grok-imagine-video-1.5-lite (più economico)</option>
              <option value="grok-imagine-video-1.5">grok-imagine-video-1.5 (qualità alta)</option>
            </select>
          </div>
          <div class="field">
            <label for="duration">Durata (secondi)</label>
            <input id="duration" v-model.number="settings.duration" type="number" min="1" max="15" />
          </div>
          <div class="field">
            <label for="resolution">Risoluzione</label>
            <select id="resolution" v-model="settings.resolution">
              <option value="480p">480p</option>
              <option value="720p">720p</option>
              <option value="1080p">1080p</option>
            </select>
          </div>
          <div class="field">
            <label for="prompt">Prompt</label>
            <textarea id="prompt" v-model="settings.prompt"></textarea>
          </div>
          <div class="actions">
            <button class="btn btn--gold" type="button" @click="saveSettings">Salva</button>
            <button class="btn btn--secondary" type="button" @click="showSettings = false">Chiudi</button>
          </div>
        </section>

        <section v-if="step === 'welcome'" class="panel">
          <div
            class="dropzone"
            :class="{ 'is-dragover': dragOver }"
            role="button"
            tabindex="0"
            @click="openFilePicker"
            @keydown.enter.prevent="openFilePicker"
            @keydown.space.prevent="openFilePicker"
            @dragover="onDragOver"
            @dragleave="onDragLeave"
            @drop="onDrop"
          >
            <div class="dropzone__icon" aria-hidden="true"></div>
            <p class="dropzone__title">Trascina qui la tua foto</p>
            <p class="dropzone__hint">oppure scegli dal disco · su mobile puoi usare la fotocamera</p>
          </div>
          <div class="actions">
            <button class="btn btn--primary" type="button" @click.stop="openFilePicker">Carica dal disco</button>
            <button class="btn btn--secondary" type="button" @click.stop="openCamera">Apri fotocamera</button>
          </div>
        </section>

        <section v-else-if="step === 'preview'" class="panel preview">
          <div class="preview__frame">
            <img :src="imageDataUrl" :alt="imageName || 'Anteprima foto'" />
          </div>
          <p class="preview__meta">{{ imageName || 'Foto pronta' }} · pronta per diventare un elfo</p>
          <div class="actions">
            <button class="btn btn--primary" type="button" @click="startGeneration">Trasforma in elfo</button>
            <button class="btn btn--secondary" type="button" @click="openFilePicker">Cambia foto</button>
            <button class="btn btn--secondary" type="button" @click="openCamera">Scatta di nuovo</button>
          </div>
        </section>

        <section v-else-if="step === 'loading'" class="panel loading" aria-live="polite">
          <div class="spinner" role="status" aria-label="Caricamento">
            <div class="spinner__ring"></div>
            <div class="spinner__ornament" aria-hidden="true"></div>
          </div>
          <h2 class="loading__title">Attendi… gli elfi sono al lavoro</h2>
          <p class="loading__status">
            <span>{{ statusText }}</span><span class="loading__dots"></span>
          </p>
          <p v-if="requestId" class="preview__meta">Job: {{ requestId }}</p>
          <div class="actions">
            <button class="btn btn--secondary" type="button" @click="resetToUpload">Annulla</button>
          </div>
        </section>

        <section v-else-if="step === 'result'" class="panel result">
          <h2 class="result__title">Ecco il tuo Elf Yourself</h2>
          <div class="preview">
            <div class="preview__frame">
              <video :src="videoUrl" controls playsinline autoplay loop></video>
            </div>
          </div>
          <div class="actions">
            <button class="btn btn--gold" type="button" @click="downloadVideo">Scarica</button>
            <button class="btn btn--primary" type="button" @click="shareVideo">Condividi</button>
            <button class="btn btn--secondary" type="button" @click="startGeneration">Rigenera</button>
            <button class="btn btn--secondary" type="button" @click="newPhoto">Nuova foto</button>
          </div>
        </section>

        <p v-if="error" class="error" role="alert">{{ error }}</p>

        <p class="footer-note">Static Vue · nessuna build Node · pronto per GitHub Pages</p>
      </main>

      <input
        ref="fileInput"
        class="sr-only"
        type="file"
        accept="image/*"
        @change="onFileChange"
      />
      <input
        ref="cameraInput"
        class="sr-only"
        type="file"
        accept="image/*"
        capture="environment"
        @change="onFileChange"
      />
    `,
  }).mount("#app");
})();
