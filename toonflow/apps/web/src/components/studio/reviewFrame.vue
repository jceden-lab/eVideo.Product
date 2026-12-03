<template>
  <div class="reviewFrame" :class="{ closeCrop: version === 2 }">
    <img :src="image" :alt="`${shot.label} · V${version} 构图示意`" />
    <i aria-hidden="true"></i><span aria-hidden="true">{{ version === 1 ? '全幅' : '收紧' }} / V{{ version }}</span>
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import { frameUrl } from './studioArtwork';
import type { ReviewShot, ReviewVersion } from './reviewSession';
const props = defineProps<{ templateId: string; shot: ReviewShot; version: ReviewVersion }>();
const image = computed(() => frameUrl(props.templateId, props.shot.take));
</script>
<style scoped lang="scss">
.reviewFrame { position: relative; overflow: hidden; aspect-ratio: 640 / 330; background: #17191a;
  img { width: 100%; height: 100%; display: block; object-fit: cover; }
  &.closeCrop img { transform: scale(1.26); transform-origin: 56% 52%; }
  i { position: absolute; inset: 8%; border: 1px solid #ffffff80; pointer-events: none; }
  span { position: absolute; bottom: 8%; left: 8%; padding: 2px 8px; background: #17191ad9; color: white; font: 11px/1.6 monospace; }
}
</style>
