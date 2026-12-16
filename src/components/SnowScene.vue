<script setup>
import { onMounted, ref } from "vue";

const snowflakes = ref([]);

onMounted(() => {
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
});
</script>

<template>
  <div class="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
    <div
      class="absolute inset-0"
      style="
        background:
          radial-gradient(ellipse 80% 50% at 50% -10%, rgba(196, 30, 58, 0.28), transparent 55%),
          radial-gradient(ellipse 60% 40% at 90% 80%, rgba(212, 160, 23, 0.15), transparent 50%),
          radial-gradient(ellipse 50% 35% at 10% 70%, rgba(11, 61, 46, 0.9), transparent 50%),
          linear-gradient(180deg, #0a2f24 0%, #06261c 45%, #041510 100%);
      "
    />
    <div
      v-for="flake in snowflakes"
      :key="flake.id"
      class="animate-fall absolute top-[-12px] rounded-full bg-snow/85 shadow-[0_0_6px_rgba(247,243,234,0.4)]"
      :style="{
        left: flake.left,
        width: flake.size,
        height: flake.size,
        animationDuration: flake.duration,
        animationDelay: flake.delay,
        opacity: flake.opacity,
      }"
    />
    <div
      class="absolute inset-x-0 bottom-0 h-[28vh] opacity-70"
      style="
        background:
          linear-gradient(135deg, transparent 40%, rgba(6, 38, 28, 0.85) 40.5%, transparent 41%),
          linear-gradient(160deg, transparent 55%, rgba(8, 48, 36, 0.9) 55.5%, transparent 56%),
          linear-gradient(200deg, transparent 48%, rgba(5, 32, 24, 0.95) 48.5%, transparent 49%);
        background-size: 40% 100%, 35% 100%, 45% 100%;
        background-position: 5% bottom, 50% bottom, 90% bottom;
        background-repeat: no-repeat;
      "
    />
  </div>
</template>
