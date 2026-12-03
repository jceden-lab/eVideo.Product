<template>
  <section v-if="sheet===13"><div class="workTools"><div><small class="eyebrow">身份 / 离线优先</small><h2>本机工作区无需登录</h2></div><span class="stamp">合成身份 · 不收集凭据</span></div>
    <div class="deskSplit"><div><small class="eyebrow">授权状态预演</small><h2 role="status">{{states[ui.identity]}}</h2><p>{{messages[ui.identity]}}</p><div class="actionGroup">
      <button v-if="ui.identity!==1 && ui.identity!==2" @click="ui.identity=1">预览授权等待态</button><template v-if="ui.identity===1"><button @click="ui.identity=0">取消授权演示</button><button @click="ui.identity=2">模拟授权完成</button></template><template v-if="ui.identity===2"><button @click="ui.identity=3">模拟会话过期</button><button @click="ui.identity=4">模拟退出</button></template></div><p><button disabled>真实登录</button></p></div>
    <div><small class="eyebrow">始终可用 / 本地入口</small><h3>{{name}}</h3><p>无需重试授权。继续查看当前示例镜头，或退出评审回原工作区。</p><button class="primaryAction" @click="session.follow(4)">继续本地故事板 →</button></div></div>
    <div class="actionLine"><small>这里的授权、过期和退出均不改变真实会话。</small><button @click="session.follow(14)">查看团队操作限制 →</button></div>
  </section>
  <section v-else><div class="workTools"><div><small class="eyebrow">团队 / 权限样单</small><h2>{{name}} · 审阅空间</h2></div><label>模拟角色 <select v-model="ui.role"><option v-for="(r,i) in roles" :key="r" :value="i">{{r}}</option></select></label></div>
    <div class="switchBar" role="group" aria-label="团队视图"><button v-for="(s,i) in ['审阅样单','云资产范围']" :key="s" :aria-pressed="ui.team===i" @click="ui.team=i">{{s}}</button></div>
    <div class="deskSplit"><div><small class="eyebrow">{{ui.team?'资产 / 范围草案':'样单 / 当前采用版本'}}</small><h3>{{ui.team?template.input:current.label+' · V'+current.version}}</h3><p>{{ui.team?'这里只预览可见范围，没有云端素材。':current.text}}</p><label>拟共享范围 <select v-model="ui.audience" :disabled="!canDraft"><option v-for="(a,i) in audiences" :key="a" :value="i">{{a}}</option></select></label><p>实际共享：无</p></div>
    <div><small class="eyebrow">权限核对</small><dl class="facts"><dt>示例身份</dt><dd>{{states[ui.identity]}}</dd><dt>角色</dt><dd>{{roles[ui.role]}}</dd><dt>草案可见范围</dt><dd>{{audiences[ui.audience]}}</dd></dl><p class="warn" role="status">{{reason}}</p><button disabled>{{ui.team?'发布到团队':'发送审阅'}}</button></div></div>
    <div class="actionLine"><button @click="session.follow(13)">核对身份状态</button><button @click="session.follow(4)">返回本地创作 →</button></div>
  </section>
</template>
<script setup lang="ts">
import {computed} from 'vue';import type {ReviewSession} from './reviewSession';
const {session}=defineProps<{session:ReviewSession}>(),{sheet,ui,name,current,template}=session;
const states=['未登录','等待企业授权','示例会话有效','会话已过期','已退出'],messages=['没有会话；本地创作可用。','仅演示等待，不会打开登录站点或发送验证码。','这是临时示例身份，不是服务端认证结果。','需身份的操作暂停，本机草稿不受影响。','身份演示已退出，不会删除本机数据。'];
const roles=['编辑者','审阅者','只读访客'],audiences=['仅自己','项目成员','指定审阅者'];
const canDraft=computed(()=>ui.role===0 && ui.identity===2);
const reason=computed(()=>[ui.identity!==2?`${states[ui.identity]}，不能对外送审。`:'',ui.role===2?'只读角色不能修改范围或发布。':ui.role===1?'审阅者只能查看样单。':'',canDraft.value?'仅能调整内存草案，未批准上传、审批或发布。':'没有执行云操作。'].filter(Boolean).join(''));
</script>
