<template>
  <div class="phaseRail" role="group" aria-label="制作环节">
    <button v-for="(phase,i) in productionPhases" :key="phase.id" :disabled="disabled" :aria-pressed="selected===i" @click="emit('select',i)">
      <small>{{numbersOnly?'':'环节 '}}0{{i+1}}</small><b>{{ phase.label }}</b><span>{{ captions[i] }}</span>
    </button>
  </div>
</template>
<script setup lang="ts">
import { productionPhases } from './productionPhases';
defineProps<{ selected:number; captions:readonly string[]; disabled?:boolean; numbersOnly?:boolean }>();
const emit=defineEmits<{select:[index:number]}>();
</script>
<style scoped lang="scss">
.phaseRail {display:flex;flex-wrap:wrap;gap:8px;button{flex:1 1 105px;text-align:start;min-width:0;b,small,span{display:block;}b{margin:5px 0;}}}
</style>
