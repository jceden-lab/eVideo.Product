<template>
  <section class="creativeDesk" aria-labelledby="deskTitle">
    <header class="deskHeader">
      <div><span class="folio">EVIDEO STUDIO <i>/</i> WORKSPACE</span><h1 id="deskTitle" tabindex="-1">创作台</h1></div>
      <div class="actions">
        <el-button v-if="project" :disabled="disabled" @click="emit('create')">新建或打开项目</el-button>
        <el-button type="primary" :title="project ? `继续创作：${project.name}` : undefined" :disabled="disabled" @click="project ? emit('open', project) : emit('create')">
          {{ project ? '继续创作' : '新建或打开项目' }}<span v-if="project" class="resumeName"> · {{ project.name }}</span><span aria-hidden="true">　↗</span>
        </el-button>
      </div>
    </header>
    <templateShelf showVideo @fork="t=>emit('fork',t)" />
    <el-button text @click="emit('study')">看《纸船》分镜拆解 →</el-button>
    <section class="recentArea" aria-labelledby="recentTitle">
      <header><h2 id="recentTitle">最近项目</h2><button type="button" @click="emit('section', 'projects')">全部项目 <span aria-hidden="true">↗</span></button></header>
      <button v-if="project" type="button" class="recentProject" :disabled="disabled" @click="emit('open', project)">
        <projectCover :key="project.directory" :directory="project.directory" />
        <span><b>{{ project.name }}</b><small>最近打开 · {{ new Date(project.lastOpenedAt).toLocaleString() }}</small></span>
        <span class="openArrow" aria-hidden="true">→</span>
      </button>
      <p v-else class="emptyNote"><icon-folder :size="22" aria-hidden="true" /><span>还没有本地项目。新建后，可以在这里接着创作。</span></p>
    </section>
  </section>
</template>
<script setup lang="ts">
import templateShelf from "./templateShelf.vue";
import type {StudioTemplate} from "./studioCatalog";
import { IconFolder } from "@tabler/icons-vue";
import type { Project } from "@/stores/workspace";
import projectCover from "@/pages/home/pages/projects/projectCover.vue";
defineProps<{ project?: Project; disabled: boolean }>();
const emit = defineEmits<{ create: []; open: [project: Project]; section: [section: string]; study: []; fork: [t:StudioTemplate] }>();
</script>
<style scoped lang="scss">
.creativeDesk {
  max-width: 1240px; margin: 0 auto; color: var(--el-text-color-primary); container-type: inline-size;
  button { font: inherit; cursor: pointer; }
  button:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
  .folio { display: flex; align-items: center; gap: 9px; font: 600 0.69rem/1.4 Consolas, 'Microsoft YaHei', sans-serif; letter-spacing: .12em; }
  .folio i:not(.redMark) { opacity: .55; font-style: normal; }
  .deskHeader, .recentArea header { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
  .deskHeader { margin-bottom: 18px;
    .folio { color: var(--el-text-color-secondary); }
    h1 { margin: 4px 0 0; font-size: clamp(1.6rem, 3vw, 2.1rem); line-height: 1.2; }
    .actions { display: flex; gap: 8px; .el-button { margin: 0; min-height: 36px; } }
  }
  .resumeName { display:inline-block; max-width:min(16ch,32vw); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .recentArea { margin-top: 24px;
    header { margin-bottom: 10px; h2 { font-size: 1.05rem; margin: 0; } button { border: 0; background: none; color: var(--el-text-color-regular); padding: 6px; font-size: .8rem; } }
    .recentProject, .emptyNote { display: flex; align-items: center; gap: 14px; width: 100%; box-sizing: border-box; border: 1px solid var(--el-border-color-lighter); border-radius: 8px; background: var(--el-fill-color-lighter); color: var(--el-text-color-regular); padding: 12px 15px; text-align: start; margin: 0; }
    .recentProject { span { min-width: 0; } b, small { display: block; overflow-wrap: anywhere; } small { margin-top: 3px; color: var(--el-text-color-secondary); } .projectCover { width: 64px; height: 40px; border-radius: 3px; } .openArrow { margin-inline-start: auto; } }
    .emptyNote { font-size: .85rem; svg { flex-shrink: 0; } }
  }
}
</style>
