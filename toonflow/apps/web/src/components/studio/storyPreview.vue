<template>
  <section class="storyPreview">
    <small>SHOT STUDY　/　只读案例</small>
    <h1>纸船：两种构图</h1>
    <p>镜头 01 · 用中景交代环境，用近景把视线引向船头。</p>
    <dl class="caseFacts" aria-label="本案例怎么用">
      <div><dt>适用场景</dt><dd>无对白的开场镜头</dd></div>
      <div><dt>参考素材</dt><dd>一张原创首帧 · A-001</dd></div>
      <div><dt>观察重点</dt><dd>景别变化怎样转移视线</dd></div>
    </dl>
    <el-tabs v-model="tab">
      <el-tab-pane label="分镜差异" name="compare">
        <div class="frames">
          <figure v-for="version in paperBoatStudy" :key="version.name">
            <figcaption>
              {{ version.name }}
              <b>{{ version.shot }}</b>
            </figcaption>
            <img :src="version.img" :alt="version.shot" />
            <p>{{ version.note }}</p>
          </figure>
        </div>
      </el-tab-pane>
      <el-tab-pane label="首帧沿用" name="source">
        <div class="detail">
          <img :src="paperBoatStudy[0].img" alt="沿用的纸船示例首帧" />
          <div>
            <h2>A-001 · 河岸首帧</h2>
            <p>V1 和 V2 引用同一张原始首帧。近景图只表示修订后的构图，并非生成结果。</p>
          </div>
        </div>
      </el-tab-pane>
      <el-tab-pane label="送审预览" name="review">
        <div class="detail">
          <img :src="paperBoatStudy[1].img" alt="送审样单中的构图示意" />
          <div>
            <h2>只读送审样单</h2>
            <p>
              版本：V2 低机位近景
              <br />
              沿用素材：A-001
              <br />
              关注点：让船头折痕清晰，保留水面空间。
            </p>
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>
    <footer>功能预览 · 示例数据　/　不会写入项目，不产生审批、任务或费用。</footer>
  </section>
</template>
<script setup lang="ts">
import { ref } from "vue";
import { paperBoatStudy } from "./paperBoatStudy";
const tab = ref("compare");
</script>
<style scoped lang="scss">
.storyPreview {
  max-width: 1080px;
  margin: 8px auto;
  small {
    font: 600 12px monospace;
    color: var(--el-text-color-secondary);
  }
  h1 {
    font-size: 34px;
    margin: 12px 0 0;
  }
  p,
  footer {
    color: var(--el-text-color-secondary);
  }
  .caseFacts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
    margin: 18px 0;
    gap: 1px;
    background: var(--el-border-color-lighter);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
    overflow: hidden;
    div { padding: 12px 16px; background: var(--el-bg-color); }
    dt { color: var(--el-text-color-secondary); font-size: .75rem; }
    dd { margin: 5px 0 0; font-size: .9rem; }
  }
  .frames,
  .detail {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
  figure {
    margin: 0;
    border: 1px solid var(--el-border-color);
    border-radius: 8px;
    overflow: hidden;
  }
  figcaption,
  figure p {
    padding: 10px 14px;
    margin: 0;
  }
  figcaption {
    display: flex;
    justify-content: space-between;
  }
  img {
    width: 100%;
    display: block;
  }
  .detail {
    align-items: center;
  }
  .detail img {
    border-radius: 6px;
  }
  footer {
    font-size: 12px;
    border-top: 1px solid var(--el-border-color);
    padding-top: 16px;
    margin-top: 20px;
  }
  @media (max-width: 800px) {
    .frames,
    .detail {
      grid-template-columns: 1fr;
    }
  }
}
</style>
