import { createRouter, createWebHashHistory } from "vue-router";
import { useHelloStore } from "@/stores/hello";
import { checkProjectDirectory, useWorkspaceStore } from "@/stores/workspace";
import axios from 'axios';
import { ElMessage } from 'element-plus';
import { publicWeb } from "@/stores/multiTenant";
import { adminRoute } from "@/pages/multiTenant/router";
import { reviewAccess } from '@/components/studio/reviewAccess';
import { studioExtrasEnabled } from '@/components/studio/studioFeatures';
import { windowsInternalAlpha } from '@toonflow/assets/productBrand';
import type { RouteRecordRaw } from "vue-router";

const workspaceRoute: RouteRecordRaw = {
  path: "/workspace",
  beforeEnter: async () => {
    const project = useWorkspaceStore().project;
    if (!project) return publicWeb.value || windowsInternalAlpha ? { path: '/home', query: { section: 'projects' }, replace: true } : true;
    if (windowsInternalAlpha) {
      try { await checkProjectDirectory(project.directory); }
      catch (error) {
        ElMessage.warning(axios.isAxiosError(error) ? error.response?.data?.message || '无法打开项目目录' : '无法打开项目目录');
        return { path: '/home', query: { section: 'projects' }, replace: true };
      }
    }
    return true;
  },
  component: () => import("@/pages/workspace/index.vue"),
};

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: "/",
      redirect: () => publicWeb.value ? "/home" : "/hello",
    },
    {
      path: "/hello",
      beforeEnter: async () => publicWeb.value || await useHelloStore().load() ? { path: "/home", replace: true } : true,
      component: () => import("@/pages/hello/index.vue"),
    },
    {
      path: "/home",
      component: () => import("@/pages/home/index.vue"),
      ...(windowsInternalAlpha ? { children: [workspaceRoute] } : {}),
    },
    {
      path: "/canvas",
      redirect: "/workspace",
    },
    ...(!windowsInternalAlpha ? [workspaceRoute] : []),
    { path: '/studioReview', beforeEnter: () => windowsInternalAlpha && studioExtrasEnabled && reviewAccess.admitted ? true : {path:'/home',replace:true}, component: () => import('@/components/studio/reviewWorkspace.vue') },
    adminRoute,
  ],
});
export default router;
