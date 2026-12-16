export const DEFAULT_PROMPT =
  "Transform this person into a cheerful Christmas elf dancing joyfully in a cozy snowy workshop. Green elf hat with a gold bell, striped red-and-green outfit, warm fairy lights, soft snowfall, playful festive motion, cinematic holiday look.";

export const DEFAULT_SETTINGS = {
  model: "grok-imagine-video-1.5-lite",
  duration: 8,
  resolution: "720p",
  prompt: DEFAULT_PROMPT,
  pollIntervalMs: 4000,
  pollTimeoutMs: 300000,
};

export const STORAGE_KEY = "elfyourself_settings";
