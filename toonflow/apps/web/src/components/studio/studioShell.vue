<template>
  <div class="studioShell" :class="{ compact: collapsed }">
    <studioNav
      v-if="!narrow"
      :active="active"
      :project="project"
      :compact="collapsed"
      @toggle="collapsed = !collapsed"
      @select="select"
      @recent="emit('recent')" />
    <button v-else type="button" class="drawerTrigger" :aria-expanded="drawer" @click="drawer = true">☰　工作区导航</button>
    <el-drawer
      v-if="narrow"
      v-model="drawer"
      title="工作区导航"
      direction="ltr"
      size="min(250px, 85vw)"
      :withHeader="false"
      :bodyStyle="{ padding: 0 }">
      <studioNav
        :active="active"
        :project="project"
        @toggle="drawer = false"
        @select="select"
        @recent="
          drawer = false;
          emit('recent');
        " />
    </el-drawer>
    <div class="studioMain"><slot /></div>
  </div>
</template>
<script lang="ts">
import { ref } from "vue";
const collapsed = ref(false);
</script>
<script setup lang="ts">
import { onUnmounted } from "vue";
import type { Project } from "@/stores/workspace";
import studioNav from "./studioNav.vue";
defineProps<{ active: string; project?: Project }>();
const emit = defineEmits<{ select: [section: string]; recent: [] }>();
const media = matchMedia("(max-width:760px)"),
  narrow = ref(media.matches),
  drawer = ref(false);
function resize() {
  narrow.value = media.matches;
  drawer.value = false;
}
media.addEventListener("change", resize);
onUnmounted(() => media.removeEventListener("change", resize));
function select(section: string) {
  drawer.value = false;
  emit("select", section);
}
</script>
<style scoped lang="scss">
.studioShell {
  display: grid;
  grid-template-columns: 212px minmax(0, 1fr);
  height: 100dvh;
  min-height: 0;
  overflow: hidden;
  &.compact {
    grid-template-columns: 65px minmax(0, 1fr);
  }
  .studioMain {
    height: 100%;
    min-height: 0;
    min-width: 0;
    position: relative;
    overflow: hidden;
  }
  .drawerTrigger {
    background: #222527;
    color: white;
    padding: 10px;
    text-align: start;
    border: 0;
    cursor: pointer;
  }
  @media (max-width: 760px) {
    &,
    &.compact {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr);
    }
  }
}
</style>
