<template>
  <section class="about" aria-label="关于 eVideo">
    <div class="brand">
      <img :src="logoUrl" alt="" width="56" height="56" />
      <div><h2>eVideo</h2><p>Windows 内测版 · v{{ version }}</p></div>
    </div>
    <p>内测版不检查或下载上游更新。项目与素材保存在你选择的本地工作区。</p>
    <section class="credits" aria-label="开源与版权">
      <h3>开源与版权</h3>
      <p>基于 Toonflow-app v2.0.11；原著作权属于 HBAI-Ltd。本内测版不代表上游官方发行。</p>
      <details><summary>Toonflow MIT 许可证</summary><pre>{{ licenseText }}</pre></details>
      <details><summary>启动动画组件声明</summary><pre>{{ startupLicenseText }}</pre></details>
    </section>
  </section>
</template>

<script setup lang="ts">
import logoUrl from "@toonflow/assets/evideoLogo.svg";
import licenseText from "../../../../../../../LICENSE?raw";
import startupLicenseText from "../../../../../../../packages/startup/assets/license.txt?raw";

const version = import.meta.env.appVersion;
</script>

<style lang="scss" scoped>
.about {
  display: grid;
  gap: 20px;
  .brand {
    display: flex;
    align-items: center;
    gap: 14px;
    h2, p { margin: 0; }
  }
  p { color: var(--el-text-color-secondary); }
  .credits {
    padding: 16px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: var(--el-border-radius-base);
    details + details { margin-top: 10px; }
    summary { cursor: pointer; }
    pre { white-space: pre-wrap; overflow-wrap: anywhere; }
  }
}
</style>
