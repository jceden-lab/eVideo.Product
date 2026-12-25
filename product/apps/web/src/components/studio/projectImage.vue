<template>
  <figure class="projectImage"><img v-if="url" :src="url" :alt="alt" /><figcaption v-else role="status">{{ message }}</figcaption></figure>
</template>
<script setup lang="ts">
import axios from 'axios';
import { ref, watch } from 'vue';
import { readProjectImage, studioError } from './projectStudio';
const props = defineProps<{directory:string; path:string; digest?:string; alt:string}>();
const url = ref(''), message = ref('');
watch(() => [props.directory, props.path, props.digest], async (_, __, cleanup) => {
  let active = true, objectUrl = ''; cleanup(() => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); });
  url.value = ''; message.value = '正在读取图片…';
  try {
    const { blob } = await readProjectImage(props.directory, props.path, props.digest);
    if (active) url.value = objectUrl = URL.createObjectURL(blob);
  } catch (e) {
    if (!active) return;
    const reason = axios.isAxiosError(e) && e.response?.status === 404 ? '文件已被移动或删除' : studioError(e);
    message.value = `${props.digest ? '版本快照缺失或损坏，版本归属保留' : '参考图缺失或不可读，主体引用保留'}：${reason}`;
  }
}, {immediate:true});
</script>
<style scoped lang="scss">
.projectImage {margin:0;display:grid;place-items:center;background:var(--el-fill-color-light);min-height:80px;img{width:100%;height:clamp(110px,24vh,220px);object-fit:contain;}figcaption{padding:12px;overflow-wrap:anywhere;}}
</style>
