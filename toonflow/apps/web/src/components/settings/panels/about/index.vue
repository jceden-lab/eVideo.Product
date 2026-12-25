<template>
  <section class="about" :aria-label="`关于 ${productName}`">
    <div class="brand">
      <picture><img class="aboutSignature" :src="signature" alt="eVideo"/><img class="aboutSignature darkInk" :src="signatureDark" alt="eVideo"/></picture>
      <div><p>{{ productName }} · Windows 桌面版 · v{{ version }}</p></div>
    </div>
    <p>深圳市伊登软件有限公司 · <i>eden</i></p>
    <details class="credits">
      <summary>开源与版权</summary>
      <p>基于 Toonflow-app v2.0.11；原著作权属于 HBAI-Ltd。eVideo V2 是独立发行版本，不代表上游官方发行。</p>
      <details><summary>Toonflow MIT 许可证</summary><pre>{{ licenseText }}</pre></details>
      <details><summary>启动动画组件声明</summary><pre>{{ startupLicenseText }}</pre></details>
    </details>
  </section>
</template>

<script setup lang="ts">
import signature from "@toonflow/assets/evideoWordmark.svg";
import signatureDark from "@toonflow/assets/evideoWordmarkDark.svg";
import licenseText from "../../../../../../../LICENSE?raw";
import startupLicenseText from "../../../../../../../packages/startup/assets/license.txt?raw";
import { productDisplayName } from "@/lib/productIdentity";

const version = import.meta.env.appVersion;
const productName = productDisplayName();
</script>

<style lang="scss" scoped>
.about {
  display: grid;
  gap: 20px;
  .aboutSignature{display:block;width:140px;height:auto;&.darkInk{display:none}.dark &{display:none;&.darkInk{display:block}}}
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
