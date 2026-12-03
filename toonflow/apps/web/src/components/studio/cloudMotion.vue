<template>
  <picture class="cloudMotion" :class="{ lettering }">
    <source media="(prefers-reduced-motion: reduce)" :srcset="still" />
    <img :src="uiSettings.startupAnimation ? moving : still" :alt="label" draggable="false" />
  </picture>
</template>
<script setup lang="ts">
import { computed } from "vue";
import { uiSettings } from "@/stores/settings";
import cloudCard from "@toonflow/assets/cloudCard.svg";
import cloudCardStill from "@toonflow/assets/cloudCardStill.svg";
import cloudGuide from "@toonflow/assets/cloudGuide.svg";
import cloudGuideStill from "@toonflow/assets/cloudGuideStill.svg";
import edenWave from "@toonflow/assets/edenWave.svg";
import edenStill from "@toonflow/assets/edenStill.svg";
import edenWaveDark from "@toonflow/assets/edenWaveDark.svg";
import edenStillDark from "@toonflow/assets/edenStillDark.svg";
const props = defineProps<{ card?: boolean; mascot?: boolean; lightInk?: boolean; label?: string }>();
const lettering = computed(() => !props.mascot && uiSettings.value.edenGuide);
const moving = computed(() => (lettering.value ? (props.lightInk ? edenWaveDark : edenWave) : props.card ? cloudCard : cloudGuide));
const still = computed(() =>
  lettering.value ? (props.lightInk ? edenStillDark : edenStill) : props.card ? cloudCardStill : cloudGuideStill,
);
</script>
<style scoped lang="scss">
.cloudMotion {
  display: inline-block;
  min-width: 0;
  min-height: 0;
  .dark &.lettering img {
    filter: brightness(0) invert(1);
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
}
</style>
