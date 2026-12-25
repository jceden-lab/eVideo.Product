<template>
  <section class="projectContent" aria-label="项目内容">
    <nav class="contentNav" data-tour="content-nav" aria-label="项目内容导航">
      <button type="button" class="overviewEntry" :aria-current="!activeItem ? 'page' : undefined" @click="select(null)">
        <icon-layout-grid :size="16" aria-hidden="true" /><span>工程概览</span>
      </button>
      <section v-for="group in navigation" :key="group.kind" class="navGroup" :aria-label="group.label">
        <header><h2>{{ group.label }}</h2><span class="navCount">{{ group.count }}</span></header>
        <ul v-if="group.items.length">
          <li v-for="item in group.items" :key="item.key">
            <button type="button" :aria-current="activeItem?.key === item.key ? 'page' : undefined" :title="item.title" @click="select({ kind: item.kind, id: item.id })">
              <span class="itemTitle">{{ item.title }}</span>
              <span v-if="item.subtitle" class="itemSubtitle">{{ item.subtitle }}</span>
            </button>
          </li>
        </ul>
        <p v-else class="navEmpty">{{ group.emptyText }}</p>
        <button v-if="group.kind === 'asset'" type="button" class="navAction" :disabled="!project" @click="openRegister">
          <icon-upload :size="14" aria-hidden="true" /><span>登记本机视频</span>
        </button>
      </section>
    </nav>

    <div ref="detail" class="contentDetail" data-tour="content-detail" tabindex="-1">
      <div v-if="state === 'loading'" class="contentState" role="status">
        <icon-loader-2 class="spin" :size="18" aria-hidden="true" /><span>正在读取工程内容…</span>
      </div>
      <div v-else-if="state === 'error'" class="contentState isError" role="alert">
        <icon-alert-triangle :size="20" aria-hidden="true" />
        <div><strong>读取工程内容失败</strong><p>{{ error }}</p></div>
        <el-button :loading="refreshing" @click="reload">重新读取</el-button>
      </div>
      <template v-else>
        <div v-if="error" class="contentAlert" role="alert">
          <icon-alert-triangle :size="16" aria-hidden="true" /><span>{{ error }}</span>
          <el-button size="small" text :loading="refreshing" @click="reload">重新读取</el-button>
        </div>

        <div v-if="!project" class="contentState isEmpty" role="status">
          <icon-folder :size="22" aria-hidden="true" />
          <div>
            <strong>这个项目还没有工程数据</strong>
            <p>通过「AI 创作」开始创作后，故事、角色、场景、镜头和素材会显示在这里。较早创建的项目需要先建立工程数据。</p>
          </div>
          <el-button :loading="initializing" @click="createProjectFile">建立工程数据</el-button>
        </div>

        <article v-else-if="!activeItem && summary && nextStep" class="contentSheet">
          <header class="sheetHead">
            <span class="eyebrow">工程概览</span>
            <h1>{{ projectName || '当前项目' }}</h1>
            <p v-if="updatedText" class="sheetMeta">最近更新 {{ updatedText }}</p>
          </header>

          <dl class="overviewStats">
            <div><dt>故事</dt><dd>{{ summary.hasStory ? (summary.storyTitle || '已有故事') : '还没有' }}</dd></div>
            <div><dt>角色</dt><dd>{{ summary.characterCount }} 个</dd></div>
            <div><dt>场景</dt><dd>{{ summary.sceneCount }} 个</dd></div>
            <div><dt>镜头</dt><dd>{{ summary.shotCount }} 个</dd></div>
            <div><dt>素材</dt><dd>{{ summary.assetCount }} 个</dd></div>
          </dl>

          <projectOutputPanel :directory="directory" :assets="project.assets" />

          <section class="nextStep" aria-labelledby="projectNextStepTitle">
            <span class="eyebrow">下一步</span>
            <h2 id="projectNextStepTitle">{{ nextStep.title }}</h2>
            <p class="nextStepText">{{ nextStep.description }}</p>
            <p v-if="nextStep.note" class="policyNote"><icon-info-circle :size="15" aria-hidden="true" /><span>{{ nextStep.note }}</span></p>
            <div v-if="nextStep.prompt" class="nextStepAction">
              <el-button type="primary" @click="guide">{{ nextStep.actionLabel || '在对话中继续' }}</el-button>
              <small>点击后只会把建议写入「AI 创作」的输入框，你可以修改后再发送；执行前仍需你确认创作计划。</small>
            </div>
          </section>
        </article>

        <article v-else-if="activeItem?.kind === 'story'" class="contentSheet">
          <header class="sheetHead">
            <span class="eyebrow">故事</span>
            <h1>{{ story?.title.trim() || '未命名故事' }}</h1>
          </header>
          <section class="contentField">
            <h2>故事简介</h2>
            <p v-if="story?.synopsis.trim()" class="prose">{{ story.synopsis }}</p>
            <p v-else class="contentMuted">还没有填写故事简介。</p>
          </section>
          <section class="contentField">
            <h2>故事正文</h2>
            <div v-if="story?.script.trim()" class="prose scriptBody">{{ story.script }}</div>
            <p v-else class="contentMuted">还没有故事正文。</p>
          </section>
          <section v-if="summary" class="contentField">
            <h2>创作信息</h2>
            <dl class="factList">
              <div><dt>角色</dt><dd>{{ summary.characterCount }} 个</dd></div>
              <div><dt>场景</dt><dd>{{ summary.sceneCount }} 个</dd></div>
              <div><dt>镜头</dt><dd>{{ summary.shotCount }} 个</dd></div>
              <div><dt>素材</dt><dd>{{ summary.assetCount }} 个</dd></div>
              <div v-if="updatedText"><dt>最近更新</dt><dd>{{ updatedText }}</dd></div>
            </dl>
          </section>
        </article>

        <article v-else-if="activeItem?.kind === 'character' && character && relations" class="contentSheet">
          <header class="sheetHead">
            <span class="eyebrow">角色</span>
            <h1>{{ character.name.trim() || '未命名角色' }}</h1>
          </header>
          <section class="contentField">
            <h2>角色设定</h2>
            <p v-if="character.description.trim()" class="prose">{{ character.description }}</p>
            <p v-else class="contentMuted">还没有角色设定。可以在对话中让 AI 补充外观、性格和背景。</p>
          </section>
          <section class="contentField">
            <h2>视觉素材</h2>
            <contentAssetRefs :directory="directory" :ids="character.referenceAssetIds" :relations="relations"
              emptyText="还没有关联参考素材。" @select="selectAsset" />
          </section>
          <section class="contentField">
            <h2>出场镜头</h2>
            <ul v-if="characterShots.length" class="linkList">
              <li v-for="shot in characterShots" :key="shot.id">
                <button type="button" @click="select({ kind: 'shot', id: shot.id })">
                  <b>{{ shotDisplayTitle(shot) }}</b><span>{{ snippet(shot.description, 40) || '还没有镜头描述' }}</span>
                </button>
              </li>
            </ul>
            <p v-else class="contentMuted">还没有镜头引用这个角色。</p>
          </section>
        </article>

        <article v-else-if="activeItem?.kind === 'scene' && scene && relations" class="contentSheet">
          <header class="sheetHead">
            <span class="eyebrow">场景</span>
            <h1>{{ scene.name.trim() || '未命名场景' }}</h1>
          </header>
          <section class="contentField">
            <h2>环境描述</h2>
            <p v-if="scene.description.trim()" class="prose">{{ scene.description }}</p>
            <p v-else class="contentMuted">还没有环境描述。可以在对话中让 AI 补充场景的时间、地点和氛围。</p>
          </section>
          <section class="contentField">
            <h2>视觉素材</h2>
            <contentAssetRefs :directory="directory" :ids="scene.referenceAssetIds" :relations="relations"
              emptyText="还没有关联参考素材。" @select="selectAsset" />
          </section>
          <section class="contentField">
            <h2>相关镜头</h2>
            <ul v-if="sceneShots.length" class="linkList">
              <li v-for="shot in sceneShots" :key="shot.id">
                <button type="button" @click="select({ kind: 'shot', id: shot.id })">
                  <b>{{ shotDisplayTitle(shot) }}</b><span>{{ snippet(shot.description, 40) || '还没有镜头描述' }}</span>
                </button>
              </li>
            </ul>
            <p v-else class="contentMuted">还没有镜头使用这个场景。</p>
          </section>
        </article>

        <article v-else-if="activeItem?.kind === 'shot' && shot && relations" class="contentSheet">
          <header class="sheetHead">
            <span class="eyebrow">镜头</span>
            <h1>{{ shotDisplayTitle(shot) }}</h1>
            <p class="sheetMeta">{{ shotMediaState.label }}</p>
          </header>
          <section class="contentField">
            <h2>镜头描述</h2>
            <p v-if="shot.description.trim()" class="prose">{{ shot.description }}</p>
            <p v-else class="contentMuted">还没有镜头描述。可以在对话中让 AI 补充景别、构图和画面内容。</p>
          </section>
          <section class="contentField">
            <h2>关联场景</h2>
            <p v-if="shotScene"><button type="button" class="linkButton" @click="select({ kind: 'scene', id: shotScene.id })">{{ shotScene.name }}</button></p>
            <p v-else class="contentMuted">还没有关联场景。</p>
          </section>
          <section class="contentField">
            <h2>关联角色</h2>
            <ul v-if="shotCharacters.length" class="chipList">
              <li v-for="item in shotCharacters" :key="item.id">
                <button type="button" class="linkButton" @click="select({ kind: 'character', id: item.id })">{{ item.name }}</button>
              </li>
            </ul>
            <p v-else class="contentMuted">还没有关联角色。</p>
          </section>
          <section class="contentField">
            <h2>图片与视频素材</h2>
            <contentAssetRefs :directory="directory" :ids="shot.outputAssetIds" :relations="relations"
              emptyText="这个镜头还没有关联产物素材。" @select="selectAsset" />
            <p class="fieldNote">{{ shotMediaState.detail }}</p>
          </section>
        </article>

        <article v-else-if="activeItem?.kind === 'asset' && asset && relations" class="contentSheet">
          <header class="sheetHead">
            <span class="eyebrow">素材</span>
            <h1>{{ assetName }}</h1>
          </header>
          <section class="contentField">
            <h2>预览</h2>
            <projectAssetPreview :directory="directory" :asset="asset" :name="assetName" />
          </section>
          <section class="contentField">
            <h2>基本信息</h2>
            <dl class="factList">
              <div><dt>类型</dt><dd>{{ assetKindLabel(asset.kind) }}</dd></div>
              <div><dt>来源</dt><dd>{{ assetOriginLabel(asset.origin) }}</dd></div>
              <div><dt>文件名</dt><dd>{{ assetName }}</dd></div>
            </dl>
          </section>
          <section class="contentField">
            <h2>关联关系</h2>
            <dl v-if="assetLinks.length" class="factList">
              <div v-for="link in assetLinks" :key="link.label">
                <dt>{{ link.label }}</dt>
                <dd>
                  <button v-for="target in link.targets" :key="target.key" type="button" class="linkButton" @click="select(target.selection)">{{ target.name }}</button>
                </dd>
              </div>
            </dl>
            <p v-else class="contentMuted">这个素材还没有被角色、场景或镜头引用。</p>
          </section>
        </article>

        <article v-else class="contentSheet">
          <header class="sheetHead"><span class="eyebrow">项目内容</span><h1>所选内容已不存在</h1></header>
          <p class="contentMuted">它可能已被修改或删除，请从左侧重新选择，或回到工程概览。</p>
          <el-button @click="select(null)">回到工程概览</el-button>
        </article>
      </template>
    </div>
    <localVideoRegisterDialog v-model="registerOpen" :directory="directory" :revision="project?.revision ?? 0"
      :registeredPaths="assetPaths" @registered="onRegistered" />
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { locale, translate } from "@toonflow/i18n/vue";
import { IconAlertTriangle, IconFolder, IconInfoCircle, IconLayoutGrid, IconLoader2, IconUpload } from "@tabler/icons-vue";
import contentAssetRefs from "./contentAssetRefs.vue";
import projectAssetPreview from "./projectAssetPreview.vue";
import localVideoRegisterDialog from "./localVideoRegisterDialog.vue";
import projectOutputPanel from "./projectOutputPanel.vue";
import { useProjectContent } from "@/lib/projectContentState";
import {
  assetDisplayName, assetKindLabel, assetOriginLabel, buildContentNavigation, buildContentRelations,
  contentSelectionKey, findContentNavItem, formatProjectTime, overviewSelectionKey, resolveNextStep, shotDisplayTitle,
  snippet, summarizeProjectContent, type ContentSelection,
} from "@/lib/projectContentModel";

const props = defineProps<{ directory: string; projectName: string }>();
const emit = defineEmits<{ guide: [prompt: string] }>();

const content = useProjectContent(computed(() => props.directory));
const { state, refreshing, initializing, error, project } = content;

const selection = ref<ContentSelection | null>(null);
const detail = ref<HTMLElement>();
const selectionKey = computed(() => selection.value ? contentSelectionKey(selection.value) : overviewSelectionKey);

const relations = computed(() => project.value ? buildContentRelations(project.value) : null);
const navigation = computed(() => {
  void locale.value;
  return project.value ? buildContentNavigation(project.value) : [];
});
const summary = computed(() => project.value ? summarizeProjectContent(project.value) : null);
const nextStep = computed(() => {
  void locale.value;
  return project.value ? resolveNextStep(project.value) : null;
});
const updatedText = computed(() => project.value ? formatProjectTime(project.value.updatedAt) : "");

const activeItem = computed(() => findContentNavItem(navigation.value, selection.value));
const story = computed(() => project.value?.story ?? null);
const character = computed(() => activeItem.value?.kind === "character" ? relations.value?.characterById.get(activeItem.value.id) ?? null : null);
const scene = computed(() => activeItem.value?.kind === "scene" ? relations.value?.sceneById.get(activeItem.value.id) ?? null : null);
const shot = computed(() => activeItem.value?.kind === "shot" ? relations.value?.shotById.get(activeItem.value.id) ?? null : null);
const asset = computed(() => activeItem.value?.kind === "asset" ? relations.value?.assetById.get(activeItem.value.id) ?? null : null);
const assetName = computed(() => {
  void locale.value;
  if (!asset.value || !relations.value) return "";
  return assetDisplayName(asset.value, relations.value.assetIndexById.get(asset.value.id) ?? 0);
});

const characterShots = computed(() => character.value ? [...relations.value?.shotsByCharacter.get(character.value.id) ?? []].sort((a, b) => a.order - b.order) : []);
const sceneShots = computed(() => scene.value ? [...relations.value?.shotsByScene.get(scene.value.id) ?? []].sort((a, b) => a.order - b.order) : []);
const shotScene = computed(() => shot.value?.sceneId ? relations.value?.sceneById.get(shot.value.sceneId) ?? null : null);
const shotCharacters = computed(() => (shot.value?.characterIds ?? []).flatMap(id => {
  const target = relations.value?.characterById.get(id);
  return target ? [target] : [];
}));

const shotMediaState = computed(() => {
  const count = shot.value?.outputAssetIds.length ?? 0;
  return {
    label: count ? translate("已关联 {0} 个产物素材", [count]) : translate("尚未关联产物素材"),
    detail: translate("本版本不记录单独的镜头生成状态；这里只反映工程中实际登记的产物素材。"),
  };
});

type AssetLink = { label: string; targets: { key: string; name: string; selection: ContentSelection }[] };
const assetLinks = computed<AssetLink[]>(() => {
  const current = asset.value;
  const map = relations.value;
  if (!current || !map) return [];
  const links: AssetLink[] = [];
  const characters = (map.charactersByAsset.get(current.id) ?? []).map(item => ({
    key: `character:${item.id}`, name: item.name.trim() || translate("未命名角色"), selection: { kind: "character" as const, id: item.id },
  }));
  if (characters.length) links.push({ label: translate("角色参考素材"), targets: characters });
  const scenes = (map.scenesByAsset.get(current.id) ?? []).map(item => ({
    key: `scene:${item.id}`, name: item.name.trim() || translate("未命名场景"), selection: { kind: "scene" as const, id: item.id },
  }));
  if (scenes.length) links.push({ label: translate("场景参考素材"), targets: scenes });
  const shots = [...map.shotsByOutputAsset.get(current.id) ?? []].sort((a, b) => a.order - b.order).map(item => ({
    key: `shot:${item.id}`, name: shotDisplayTitle(item), selection: { kind: "shot" as const, id: item.id },
  }));
  if (shots.length) links.push({ label: translate("镜头产物素材"), targets: shots });
  const sources = (map.assetsDerivedFrom.get(current.id) ?? []).map(item => ({
    key: `asset:${item.id}`, name: assetDisplayName(item, map.assetIndexById.get(item.id) ?? 0), selection: { kind: "asset" as const, id: item.id },
  }));
  if (sources.length) links.push({ label: translate("衍生自"), targets: sources });
  return links;
});

function select(next: ContentSelection | null) {
  selection.value = next;
}
function selectAsset(assetId: string) {
  selection.value = { kind: "asset", id: assetId };
}
// M5-WP2（D2）：本机视频登记。登记成功后重新读取工程，并选中刚登记的素材。
const registerOpen = ref(false);
const pendingSelectPath = ref("");
const assetPaths = computed(() => project.value?.assets.map(asset => asset.path) ?? []);
function openRegister() {
  if (!project.value) return;
  registerOpen.value = true;
}
function onRegistered(path: string) {
  pendingSelectPath.value = path;
  content.reload();
}
watch(() => project.value?.assets, assets => {
  if (!pendingSelectPath.value || !assets) return;
  const found = assets.find(asset => asset.path.toLowerCase() === pendingSelectPath.value.toLowerCase());
  if (!found) return;
  selection.value = { kind: "asset", id: found.id };
  pendingSelectPath.value = "";
});
function guide() {
  const prompt = nextStep.value?.prompt;
  if (prompt) emit("guide", prompt);
}
function reload() {
  content.reload();
}
function createProjectFile() {
  void content.createProjectFile();
}

watch(selectionKey, async () => {
  await nextTick();
  detail.value?.scrollTo({ top: 0 });
});
watch(() => props.directory, () => { selection.value = null; });
</script>

<style scoped lang="scss">
.projectContent {
  display: grid;
  grid-template-columns: 232px minmax(0, 1fr);
  height: 100%;
  min-height: 0;
  min-width: 0;
  color: var(--el-text-color-primary);
  container: projectContent / inline-size;
}

.contentNav {
  min-height: 0;
  overflow: auto;
  padding: 14px 10px 18px;
  border-inline-end: 1px solid var(--el-border-color-lighter);
  background: var(--workbenchRail, var(--el-fill-color-lighter));

  button {
    display: grid;
    gap: 2px;
    width: 100%;
    min-height: 34px;
    padding: 6px 8px;
    border: 0;
    border-radius: var(--ui-radius);
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;

    &:hover { background: var(--workbenchSubtle, var(--el-fill-color)); }
    &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: -2px; }
    &[aria-current="page"] { background: var(--workbenchSubtle, var(--el-fill-color)); font-weight: 600; }
  }

  .overviewEntry {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
  }

  .navGroup {
    margin-top: 12px;

    header { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding: 0 8px 4px; }
    h2 { margin: 0; color: var(--el-text-color-secondary); font-size: 12px; font-weight: 600; letter-spacing: .04em; }
    .navCount { color: var(--el-text-color-secondary); font-size: 12px; font-variant-numeric: tabular-nums; }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 2px; }
    .itemTitle { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
    .itemSubtitle { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--el-text-color-secondary); font-size: 11px; font-weight: 400; }
    .navEmpty { margin: 0; padding: 2px 8px; color: var(--el-text-color-secondary); font-size: 12px; }
    .navAction {
      display: flex;
      align-items: center;
      gap: 5px;
      margin-top: 4px;
      padding: 4px 8px;
      border: 1px dashed var(--el-border-color);
      border-radius: var(--ui-radius);
      background: transparent;
      color: var(--el-text-color-secondary);
      font-size: 12px;
      cursor: pointer;
      &:hover:not(:disabled) { color: var(--el-color-primary); border-color: var(--el-color-primary-light-5); }
      &:disabled { opacity: .55; cursor: default; }
    }
  }
}

.contentDetail {
  min-height: 0;
  min-width: 0;
  overflow: auto;
  // 顶部给悬浮的「项目内容 / 画布」切换留出位置，底部给悬浮工具栏留出位置。
  padding: 58px clamp(16px, 3cqi, 36px) 78px;
  scroll-padding-block: 58px;
  &:focus { outline: none; }
}

.contentState {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 620px;
  margin: 8vh auto 0;
  padding: 16px 18px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--ui-radius-large);
  background: var(--el-fill-color-lighter);
  color: var(--el-text-color-secondary);
  font-size: 13px;
  line-height: 1.7;

  strong { display: block; color: var(--el-text-color-primary); font-size: 14px; }
  p { margin: 4px 0 0; }
  > div { flex: 1; min-width: 0; }
  > svg { flex: none; }

  &.isError { border-color: var(--el-color-danger-light-5, var(--el-border-color)); color: var(--el-color-danger); }
  &.isEmpty { flex-wrap: wrap; }
}

.contentAlert {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 760px;
  margin: 0 auto 16px;
  padding: 8px 12px;
  border: 1px solid var(--el-color-danger-light-5, var(--el-border-color));
  border-radius: var(--ui-radius);
  background: var(--el-fill-color-lighter);
  color: var(--el-color-danger);
  font-size: 12px;
  span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
}

.contentSheet {
  max-width: 760px;
  margin: 0 auto;
  display: grid;
  gap: 22px;
}

.sheetHead {
  display: grid;
  gap: 6px;
  h1 { margin: 0; font-size: clamp(1.3rem, 2.4cqi, 1.75rem); line-height: 1.25; overflow-wrap: anywhere; }
  .sheetMeta { margin: 0; color: var(--el-text-color-secondary); font-size: 12px; }
}

.eyebrow { color: var(--el-text-color-secondary); font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }

.overviewStats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 10px;
  margin: 0;

  > div { padding: 12px 14px; border: 1px solid var(--el-border-color-lighter); border-radius: var(--ui-radius-large); background: var(--el-bg-color); }
  dt { color: var(--el-text-color-secondary); font-size: 12px; }
  dd { margin: 4px 0 0; font-size: 15px; font-weight: 600; overflow-wrap: anywhere; }
}

.nextStep {
  display: grid;
  gap: 8px;
  padding: 18px 20px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--ui-radius-large);
  background: var(--el-fill-color-lighter);

  h2 { margin: 0; font-size: 17px; }
  .nextStepText { margin: 0; color: var(--el-text-color-regular); font-size: 13px; line-height: 1.75; }
  .policyNote {
    display: flex; align-items: flex-start; gap: 6px; margin: 2px 0 0; padding: 8px 10px;
    border-radius: var(--ui-radius); background: var(--el-bg-color);
    color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.65;
    svg { flex: none; margin-top: 2px; }
  }
  .nextStepAction { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 4px;
    small { flex: 1 1 240px; color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.6; }
  }
}

.contentField {
  display: grid;
  gap: 8px;

  h2 { margin: 0; color: var(--el-text-color-secondary); font-size: 12px; font-weight: 600; letter-spacing: .04em; }
  .fieldNote { margin: 0; color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.6; }
}

.prose {
  margin: 0;
  font-size: 14px;
  line-height: 1.85;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.scriptBody { max-width: 100%; color: var(--el-text-color-regular); }
.contentMuted { margin: 0; color: var(--el-text-color-secondary); font-size: 13px; line-height: 1.7; }

.factList {
  display: grid;
  gap: 8px;
  margin: 0;
  > div { display: grid; grid-template-columns: 88px minmax(0, 1fr); gap: 10px; align-items: baseline; }
  dt { color: var(--el-text-color-secondary); font-size: 12px; }
  dd { margin: 0; display: flex; flex-wrap: wrap; gap: 6px; font-size: 13px; overflow-wrap: anywhere; }
}

.linkList {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 6px;

  button {
    display: grid; gap: 2px; width: 100%; padding: 8px 12px; border: 1px solid var(--el-border-color-lighter);
    border-radius: var(--ui-radius); background: var(--el-bg-color); color: inherit; font: inherit; text-align: start; cursor: pointer;
    &:hover { border-color: var(--el-border-color-darker); }
    &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 2px; }
    b { font-size: 13px; font-weight: 600; }
    span { color: var(--el-text-color-secondary); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  }
}

.chipList { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }

.linkButton {
  padding: 2px 8px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 999px;
  background: var(--el-fill-color-lighter);
  color: inherit;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  &:hover { border-color: var(--el-border-color-darker); }
  &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 2px; }
}

.spin { animation: projectContentSpin 1s linear infinite; }
@keyframes projectContentSpin { to { transform: rotate(360deg); } }

@container projectContent (max-width: 700px) {
  .projectContent { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
  .contentNav {
    display: flex;
    align-items: center;
    gap: 6px;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 8px 10px;
    border-inline-end: 0;
    border-bottom: 1px solid var(--el-border-color-lighter);
    .overviewEntry { margin-bottom: 0; width: auto; flex: none; }
    .navGroup { display: flex; align-items: center; gap: 6px; margin-top: 0; flex: none;
      header { padding: 0; }
      h2 { white-space: nowrap; }
      ul { display: flex; gap: 6px; }
      li button { width: auto; max-width: 180px; min-height: 30px; padding: 4px 10px; border: 1px solid var(--el-border-color-lighter); }
      .navEmpty { display: none; }
    }
  }
  .contentDetail { padding: 52px 14px 72px; }
  .factList > div { grid-template-columns: minmax(0, 1fr); gap: 2px; }
}
</style>
