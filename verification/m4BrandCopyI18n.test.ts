import { test } from "bun:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

/**
 * EVIDEO-V2-PRODUCT-MATURITY-M4：品牌、文案与国际化产品化定向验证。
 * 只读取源码与字典，不启动桌面、不调用模型、不修改项目数据。
 */

const root = resolve(import.meta.dir, "..");
const read = (path: string) => readFile(resolve(root, path), "utf8");

test("用户可见品牌与通知标题统一为产品身份，默认系统提示不再使用旧品牌或计费话术", async () => {
  const conversation = await read("toonflow/apps/web/src/components/agent/conversation.vue");
  const singleAgent = await read("toonflow/apps/web/src/components/singleAgentDialog.vue");
  const desktopNotification = await read("toonflow/apps/desktop/src/windowsNotification.ts");
  const prompt = await read("toonflow/apps/server/src/agent/runtime/prompt.ts");

  assert.match(conversation, /title: productDisplayName\(\)/);
  assert.match(singleAgent, /title: productDisplayName\(\)/);
  assert.doesNotMatch(conversation, /title:\s*"Toonflow"/);
  assert.doesNotMatch(singleAgent, /title:\s*"Toonflow"/);
  assert.match(desktopNotification, /SetValue\('DisplayName', \$options\.appName\)/);
  assert.match(prompt, /你是 eVideo 的 AI 创作搭档/);
  assert.doesNotMatch(prompt, /Toonflow|预扣费|向 Toonflow 投诉/);
});

test("i18n 英文覆盖主要 V2 界面，非英文语言缺译回退英文，简体中文保持原文", async () => {
  const i18n = await import("../toonflow/packages/i18n/src/index.ts");
  const en = JSON.parse(await read("toonflow/packages/i18n/src/locales/en.json")) as Record<string, string>;
  const sources = JSON.parse(await read("toonflow/packages/i18n/src/messageSources.json")) as Record<string, string[]>;
  const targets = [
    "apps/web/src/components/agent/conversation.vue",
    "apps/web/src/components/agent/conversation/messageList.vue",
    "apps/web/src/components/agent/creativePlanCard.vue",
    "apps/web/src/components/agent/editPlanCard.vue",
    "apps/web/src/components/license/licenseLoginDialog.vue",
    "apps/web/src/components/license/licenseNotice.vue",
    "apps/web/src/components/studio/homeComposer.vue",
    "apps/web/src/components/studio/draftComposer.vue",
    "apps/web/src/components/studio/workbenchNav.vue",
    "apps/web/src/components/studio/workbenchUserCard.vue",
    "apps/web/src/components/studio/guideBook.vue",
    "apps/web/src/pages/home/index.vue",
    "apps/web/src/pages/workspace/index.vue",
    "apps/web/src/pages/workspace/panels/content/projectContentWorkspace.vue",
    "apps/web/src/pages/workspace/panels/content/contentAssetRefs.vue",
    "apps/web/src/pages/workspace/panels/content/projectAssetPreview.vue",
    "apps/web/src/components/settings/panels/license/index.vue",
    "apps/web/src/components/settings/panels/modelCatalog/catalogPanel.vue",
    "apps/web/src/components/settings/panels/modelCatalog/modelEditorDrawer.vue",
    "apps/web/src/components/settings/panels/modelCatalog/providerDrawer.vue",
    "apps/web/src/components/settings/index.vue",
    "apps/web/src/components/settings/panels/general/ui.vue",
    "apps/web/src/components/modelPopover.vue",
    "apps/web/src/components/settings/panels/about/index.vue",
    "apps/web/src/lib/projectContentModel.ts",
    "apps/web/src/lib/creativePlanError.ts",
    "apps/web/src/lib/userFacingError.ts",
    "apps/web/src/stores/settings.ts",
    "apps/web/src/stores/license.ts",
  ];
  const missing = Object.entries(sources)
    .filter(([key, files]) => targets.some(file => files.includes(file)) && !(key in en))
    .map(([key]) => key);
  assert.deepEqual(missing, [], `主要 V2 界面仍有英文缺译：${missing.slice(0, 10).join("、")}`);

  i18n.setLocale("en");
  assert.equal(i18n.translate("正在读取剪辑计划…"), "Loading edit plan…");
  assert.equal(i18n.translate("第 {0} 段尚未选择素材", [2]), "Clip 2 has no asset selected");
  i18n.setLocale("ja");
  assert.equal(i18n.translate("正在读取剪辑计划…"), "Loading edit plan…");
  i18n.setLocale("zh-CN");
  assert.equal(i18n.translate("正在读取剪辑计划…"), "正在读取剪辑计划…");
  assert.equal(i18n.translate("第 {0} 段尚未选择素材", [2]), "第 2 段尚未选择素材");
});

test("剪辑计划卡以秒编辑并展示缩略图、片段预览与技术信息折叠，不再暴露旧工程表单", async () => {
  const card = await read("toonflow/apps/web/src/components/agent/editPlanCard.vue");
  assert.match(card, /开始（秒）/);
  assert.match(card, /结束（秒）/);
  assert.match(card, /本段时长/);
  assert.match(card, /class="clipThumb"/);
  assert.match(card, /class="clipPreviewVideo"/);
  assert.match(card, /技术信息（排查用）/);
  assert.match(card, /确认并批准/);
  assert.doesNotMatch(card, /开始 ms|结束 ms|成片 · 派生剪辑结果|审批时工程 revision/);
});

test("版权与第三方许可声明在品牌和文案调整后保持完整", async () => {
  const about = await read("toonflow/apps/web/src/components/settings/panels/about/index.vue");
  const license = await read("toonflow/LICENSE");
  const en = JSON.parse(await read("toonflow/packages/i18n/src/locales/en.json")) as Record<string, string>;
  assert.match(about, /基于 Toonflow-app v2\.0\.11；原著作权属于 HBAI-Ltd/);
  assert.match(about, /Toonflow MIT 许可证/);
  assert.match(about, /启动动画组件声明/);
  assert.match(license, /MIT License/);
  assert.match(license, /Copyright \(c\) 2026 HBAI-Ltd/);
  assert.match(en["基于 Toonflow-app v2.0.11；原著作权属于 HBAI-Ltd。eVideo V2 是独立发行版本，不代表上游官方发行。"], /Toonflow-app v2\.0\.11/);
  assert.equal(en["Toonflow MIT 许可证"], "Toonflow MIT License");
});
