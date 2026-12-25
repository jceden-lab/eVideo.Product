<template>
  <studioShell reviewMode :active="String(sheet)" @select="section=>navigate(Number(section))">
    <div class="studioReview"><header class="reviewBar"><strong>eVideo　/　设计评审 · 合成示例</strong><el-button @click="exit">退出评审，返回工作位置</el-button></header>
      <main ref="main"><div class="pageIntro"><small>{{name}}　/　评审工作区</small><h1 ref="heading" tabindex="-1">{{ studioSheets[sheet-1] }}</h1></div>
        <div v-if="trail.length" class="returnLine"><button @click="session.back()">← 返回上一步：{{studioSheets[trail[trail.length-1]!.page-1]}}</button></div>
        <div v-if="sheet===1" class="reviewEntry"><div><b>继续评审：{{name}}</b><p>从当前镜头查看主体、对照版本、进入静帧预演。</p></div><el-button @click="open(4)">进入故事板</el-button></div>
        <p v-if="sheet===1 && shelfHint" role="status">{{shelfHint}}</p>
        <templateShelf v-if="sheet===1 || sheet===2" v-show="sheet===1" :active="sheet===1" showVideo @select="s=>{shelfChoice=s;shelfHint=''}" @fork="session.useTemplate" />
        <templateFork v-if="sheet===2" :template="candidate" review :blocked="conflict" :error="conflict?'示例目标已有文件，不能创建副本。可取消或改为空目录。':''" @cancel="open(1)" @create="session.commitTemplate"><template #target><label><input v-model="conflict" type="checkbox" /> 模拟目标非空</label></template></templateFork>
        <div v-else-if="sheet>=3" class="flowPage">
          <reviewStory v-if="sheet===4" :session="session"/><reviewSubjects v-else-if="sheet===6" :session="session"/><reviewVersions v-else-if="sheet===7" :session="session"/><reviewTimeline v-else-if="sheet===9" :session="session"/>
          <reviewProduction v-else-if="[3,5,8].includes(sheet)" :session="session"/><reviewEdit v-else-if="sheet===10" :session="session"/><reviewServices v-else-if="sheet===11 || sheet===12" :session="session"/><reviewIdentity v-else-if="sheet===13 || sheet===14" :session="session"/><reviewMedia v-else :session="session"/>
        </div>
        <footer><small>仅本次评审有效 · 不写入项目，不产生任务或费用</small><el-button text @click="sheet===1?exit():open(1)">{{sheet===1?'退出评审':'返回模板目录'}}</el-button></footer>
      </main>
    </div>
  </studioShell>
</template>
<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { useRouter, onBeforeRouteLeave } from 'vue-router';
import studioShell from './studioShell.vue';
import { studioCatalog, studioSheets, type StudioTemplate } from './studioCatalog';
import { createReviewSession } from './reviewSession';
import { reviewAccess } from './reviewAccess';
import templateShelf from './templateShelf.vue';
import templateFork from './templateFork.vue';
import reviewStory from './reviewStory.vue';
import reviewSubjects from './reviewSubjects.vue';
import reviewVersions from './reviewVersions.vue';
import reviewTimeline from './reviewTimeline.vue';
import reviewProduction from './reviewProduction.vue';
import reviewEdit from './reviewEdit.vue';
import reviewServices from './reviewServices.vue';
import reviewIdentity from './reviewIdentity.vue';
import reviewMedia from './reviewMedia.vue';
const session=createReviewSession(), {sheet,candidate,name,open,trail}=session;
const shelfChoice=ref<StudioTemplate>(studioCatalog[0]),shelfHint=ref('');
function navigate(page:number){
  if(page!==2){open(page);return;}
  if(sheet.value===2)return;
  const choice=sheet.value===1?shelfChoice.value:session.template.value;
  if(!choice.editable){shelfHint.value='这是只读案例。选择标有「可编辑模板」的作品后可创建副本。';return;}
  session.useTemplate(choice);
}
const heading=ref<HTMLElement>(), main=ref<HTMLElement>(), conflict=ref(false), router=useRouter();
function exit(){void router.replace(reviewAccess.origin);}
onBeforeRouteLeave(()=>{reviewAccess.admitted=false;});
watch(sheet,async()=>{if(sheet.value!==2) conflict.value=false; if(sheet.value>2){shelfChoice.value=studioCatalog[0];shelfHint.value='';} await nextTick(); heading.value?.focus({preventScroll:true}); main.value?.scrollTo(0,0);},{immediate:true});
</script>
<style lang="scss" scoped>
.studioReview { height:100%; display:grid; grid-template-rows:auto minmax(0,1fr); color:var(--el-text-color-primary); background:var(--el-bg-color);
  .reviewBar, footer, .reviewEntry { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; }
  .reviewBar { padding:10px 20px; border-bottom:1px solid var(--el-border-color); strong { border-left:4px solid var(--el-color-primary); padding-left:10px; } }
  main { min-width:0; overflow:auto; padding:clamp(16px,3vw,38px); }
  .pageIntro,.reviewEntry,footer,.flowPage { max-width:1200px; margin-inline:auto; } .pageIntro small,footer small { color:var(--el-text-color-secondary); } h1 { margin:4px 0 16px; }
  .reviewEntry { padding:14px 16px; border:1px solid var(--el-border-color); border-inline-start:3px solid var(--el-color-primary); margin-bottom:16px; p { margin:3px 0 0; } }
  footer { margin-top:24px; padding:10px 0; border-top:1px solid var(--el-border-color); }
  :deep(.reviewGrid) { display:grid; grid-template-columns:minmax(0,1.4fr) minmax(195px,1fr); gap:12px; }
  :deep(article) { border:1px solid var(--el-border-color); background:var(--el-fill-color-light); padding:15px; border-radius:9px; }
  :deep(.strip) { display:flex; flex-wrap:wrap; gap:5px; margin:8px 0; .el-button { margin:0; } }
  :deep(img.frame) { width:100%; aspect-ratio:640/330; object-fit:cover; border-radius:5px; }
  :deep(.warn) { padding:9px; border-left:3px solid #bb8b44; }
  :deep(:focus-visible) { outline:2px solid currentColor; outline-offset:2px; }
  .flowPage { :deep(.eyebrow),:deep(.muted) { color:var(--el-text-color-secondary); } :deep(.eyebrow) { font-size:.75rem; letter-spacing:.06em; }
    :deep(button),:deep(select) { font:inherit; font-size:.875rem; color:inherit; background:var(--el-fill-color-light); border:1px solid var(--el-border-color); border-radius:5px; padding:7px 10px; cursor:pointer; }
    :deep(button:disabled) { cursor:not-allowed; opacity:.55; } :deep(button:not(:disabled):hover) { border-color:var(--el-text-color-secondary); }
    :deep(button[aria-pressed=true]) { border-color:var(--el-color-primary); background:var(--el-color-primary-light-9); font-weight:650; }
    :deep(.primaryAction) { background:var(--el-text-color-primary); color:var(--el-bg-color); font-weight:650; }
    :deep(.workTools),:deep(.actionLine) { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding-block:10px; }
    :deep(.actionLine) { margin-top:12px; border-top:1px solid var(--el-border-color); small { display:block; color:var(--el-text-color-secondary); } }
    :deep(.switchBar),:deep(.actionGroup) { display:flex; flex-wrap:wrap; align-items:center; gap:5px; }
    :deep(.stamp) { font-size:.8rem; font-weight:650; color:var(--el-text-color-regular); }
  }
  .returnLine { max-width:1200px; margin:0 auto 8px; button { font:inherit; color:var(--el-text-color-regular); background:none; border:0; padding:4px 0; cursor:pointer; } }
  .flowPage {
    :deep(.deskSplit) { display:grid; grid-template-columns:minmax(0,1.3fr) minmax(0,1fr); margin:14px 0; border-block:1px solid var(--el-border-color); >div {min-width:0;padding:clamp(12px,2vw,24px);} >div+div {border-inline-start:1px solid var(--el-border-color); background:var(--el-fill-color-light);} h2,h3 {margin:8px 0 12px;} p,dd {overflow-wrap:anywhere;} select {max-width:100%;} }
    :deep(.facts) {display:grid;grid-template-columns:auto 1fr;gap:9px 14px;dt{color:var(--el-text-color-secondary);}dd{margin:0;}}
    :deep(.dataLine) {display:flex;align-items:baseline;flex-wrap:wrap;gap:8px 18px;border-top:1px solid var(--el-border-color);padding:10px 0;}
    :deep(.emptyPanel) { padding:18px; border:1px dashed var(--el-border-color); }
    @media(max-width:760px) { :deep(.deskSplit) {grid-template-columns:1fr;>div+div {border-inline-start:0;border-top:1px solid var(--el-border-color);}} }
  }
  @media(max-width:760px) { :deep(.reviewGrid) { grid-template-columns:1fr; } }
}
</style>
