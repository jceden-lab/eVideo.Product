<template>
  <section class="forkPage"><small>项目 / {{ review ? '评审副本' : '本地副本' }}</small><h2>{{ template.name }}</h2><p>复制三个分镜文本节点与原创首帧。原模板不变，不包含账号或任务。</p><label>副本名称 <input v-model="name" maxlength="60" :disabled="busy" /></label><p v-if="!valid" role="alert">请使用合法的 Windows 文件夹名。</p><p>{{ review ? '只创建内存示例；不会选择或写入本机目录。' : '选择一个空目录，在其中创建命名副本。非空目录和同名目标均不会覆盖。' }}</p><slot name="target"/><p v-if="error" role="alert">{{ error }}</p><div><el-button :disabled="busy" @click="emit('cancel')">取消</el-button><el-button type="primary" :disabled="!valid || busy || blocked" :loading="busy" @click="emit('create', name.trim())">{{ review ? '演示创建副本' : '选择空目录并创建' }}</el-button></div></section>
</template>
<script setup lang="ts">
import { computed, ref } from "vue";
import type { StudioTemplate } from "./studioCatalog";
const props = defineProps<{ template: StudioTemplate; review: boolean; busy?: boolean; blocked?: boolean; error?: string }>();
const emit = defineEmits<{ cancel: []; create: [name: string] }>();
const name = ref(props.template.name+' · 分镜副本');
const valid = computed(() => !!name.value.trim() && !/[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(name.value) && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name.value));
</script>
<style scoped>.forkPage{max-width:680px;margin:20px auto;padding:24px;background:var(--el-fill-color-light);color:var(--el-text-color-primary);border-radius:12px}.forkPage input{max-width:100%;padding:8px;color:inherit;background:var(--el-bg-color);border:1px solid var(--el-border-color)}[role=alert]{color:var(--el-color-danger)}</style>
