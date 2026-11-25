<template>
  <section class="creativeDesk">
    <header>
      <small>CREATIVE DESK　/　创作空间</small>
      <h1>创作台</h1>
      <p>{{ project ? "从上次打开的项目继续，或开始新的创作。" : "从一张空白分镜，开始你的第一个镜头。" }}</p>
    </header>
    <div class="hero">
      <div class="copy">
        <small>{{ project ? "PROJECT　/　最近项目" : "STORYBOARD　/　首次使用" }}</small>
        <h2>{{ project?.name || "第一镜" }}</h2>
        <p>{{ project ? "最近打开：" + new Date(project.lastOpenedAt).toLocaleString() : "给第一幕写下一个动作，再为它选一张首帧。" }}</p>
        <div class="actions">
          <el-button type="primary" :disabled="disabled" @click="project ? emit('open', project) : emit('create')">
            {{ project ? "继续创作" : "新建项目" }}
          </el-button>
          <el-button v-if="project" :disabled="disabled" @click="emit('create')">新建项目</el-button>
        </div>
      </div>
      <div class="cover">
        <projectCover v-if="project" :key="project.directory" :directory="project.directory" />
        <cloudMotion v-else card label="创作向导" />
      </div>
    </div>
    <div class="deskLinks">
      <button @click="emit('section', 'projects')">
        <small>WORKSPACE　/　项目索引</small>
        <b>我的项目　→</b>
        <span>查看与打开本机工作目录</span>
      </button>
      <button @click="emit('section', 'preview')">
        <small>LAB 01　/　功能预览 · 示例数据</small>
        <b>分镜版本对比　→</b>
        <span>看《纸船》镜头 01 如何从中景变为近景</span>
      </button>
    </div>
    <footer>
      本地创作 · 不连接云模型
      <span>
        <i>eden</i>
        　/　深圳市伊登软件有限公司
      </span>
    </footer>
  </section>
</template>
<script setup lang="ts">
import type { Project } from "@/stores/workspace";
import projectCover from "@/pages/home/pages/projects/projectCover.vue";
import cloudMotion from "./cloudMotion.vue";
defineProps<{ project?: Project; disabled: boolean }>();
const emit = defineEmits<{ create: []; open: [project: Project]; section: [section: string] }>();
</script>
<style scoped lang="scss">
.creativeDesk {
  width: min(1080px, 100%);
  margin: 0 auto;
  color: var(--el-text-color-primary);
  header {
    margin: 8px 0 22px;
  }
  small {
    font:
      600 11px/1.4 Consolas,
      "Microsoft YaHei",
      sans-serif;
    letter-spacing: 0.1em;
    color: var(--el-color-primary);
  }
  h1 {
    font-size: 38px;
    line-height: 1.2;
    margin: 12px 0 7px;
  }
  p,
  footer,
  button span {
    color: var(--el-text-color-secondary);
    font-size: 13px;
  }
  p {
    margin: 7px 0;
  }
  .hero {
    display: grid;
    grid-template-columns: 0.86fr 1.14fr;
    min-height: 285px;
    background: color-mix(in srgb, var(--el-bg-color) 92%, #c5b194);
    border: 1px solid var(--el-border-color);
    border-radius: 10px;
    overflow: hidden;
  }
  .copy {
    padding: 26px;
    display: flex;
    align-items: flex-start;
    flex-direction: column;
    min-width: 0;
    justify-content: center;
    h2 {
      font:
        600 clamp(30px, 4vw, 60px)/1.2 Georgia,
        SimSun,
        serif;
      overflow-wrap: anywhere;
      margin: 18px 0 3px;
    }
    small {
      color: var(--el-text-color-secondary);
    }
  }
  .actions {
    margin-top: 17px;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .cover {
    display: grid;
    place-items: center;
    min-height: 210px;
    background: repeating-linear-gradient(135deg, transparent 0 22px, #918f7c18 22px 23px), color-mix(in srgb, var(--el-bg-color) 82%, #aca68d);
    .cloudMotion {
      width: 66%;
      height: 195px;
    }
    .projectCover {
      height: 100%;
      aspect-ratio: auto;
    }
  }
  .deskLinks {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
    margin: 25px 0;
    button {
      border: 0;
      border-top: 1px solid var(--el-border-color);
      text-align: start;
      padding: 13px 0;
      cursor: pointer;
      background: none;
      color: inherit;
      display: grid;
      gap: 6px;
    }
    b {
      font-size: 17px;
    }
  }
  footer {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    border-top: 1px solid var(--el-border-color);
    padding: 14px 0;
    font-size: 11px;
  }
  @media (max-width: 850px) {
    .hero,
    .deskLinks {
      grid-template-columns: 1fr;
    }
    .deskLinks {
      gap: 4px;
    }
    .cover {
      min-height: 130px;
      max-height: 190px;
    }
    .cover .cloudMotion {
      height: 140px;
    }
  }
}
</style>
