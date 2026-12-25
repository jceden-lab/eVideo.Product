<template>
  <div class="imagePicker"><label>项目目录 <select :value="folder" :disabled="loading || disabled" @change="navigate(($event.target as HTMLSelectElement).value)"><option :value="folder">{{ folder || '项目根目录' }}</option><option v-if="folder" :value="parent">↑ 上一级目录</option><option v-for="dir in directories" :key="dir.path" :value="dir.path">{{ dir.name }} /</option></select></label>
    <label>项目图片 <select v-model="chosen" :disabled="loading || disabled"><option value="">选择图片</option><option v-if="chosen && !images.some(i=>i.path===chosen)" :value="chosen">{{ chosen }}</option><option v-for="image in images" :key="image.path" :value="image.path">{{ image.name }}</option></select></label>
    <button type="button" :disabled="disabled || loading" @click="navigate(folder)">刷新目录</button><small v-if="error" role="alert">{{ error }}</small><small v-else-if="!images.length && !loading">此目录没有 PNG、JPEG 或 WebP 图片。</small>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import useWorkspaceFiles from '@/lib/workspaceFiles';
import { sourceImage, studioError } from './projectStudio';
const props = defineProps<{directory:string; disabled?:boolean}>(), chosen = defineModel<string>({required:true});
const files = useWorkspaceFiles(props.directory), folder = ref(chosen.value.split('/').slice(0,-1).join('/')), entries = ref<Awaited<ReturnType<typeof files.list>>['entries']>([]), loading = ref(false), error = ref('');
const parent = computed(() => folder.value.split('/').slice(0,-1).join('/'));
const directories = computed(() => entries.value.filter(e => e.type === 'directory' && !e.name.startsWith('.') && e.path.toLowerCase() !== 'evideostudio'));
const images = computed(() => entries.value.filter(e => e.type === 'file' && sourceImage(e.path)));
async function navigate(path:string) { loading.value=true; error.value=''; try { entries.value=(await files.list(path)).entries; folder.value=path; } catch(e){error.value=studioError(e);} finally{loading.value=false;} }
onMounted(()=>navigate(folder.value));
</script>
<style scoped lang="scss">
.imagePicker{display:flex;align-items:center;flex-wrap:wrap;gap:8px;label,select{max-width:100%;}small{flex-basis:100%;}}
</style>
