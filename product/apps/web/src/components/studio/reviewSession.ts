import { computed, reactive, ref } from 'vue';
import { studioCatalog, type StudioShot, type StudioTemplate } from './studioCatalog';

export { subjectKinds } from './studioCatalog';
export type ReviewVersion = 1 | 2;
export type ReviewShot = StudioShot & {
  take: number; text: string; note: string; subjectIds: number[]; version: ReviewVersion; seconds: number; camera: number; missingNodes: string[];
};
// These keys describe the original shots. Neither their IDs nor their references depend on playback order.
const sampleShots: Record<StudioTemplate['id'], [string, number[]][]> = {
  harbor: [['quay', [1]], ['letter', [0, 2, 1]], ['beacon', [1]]],
  candle: [['table', [1, 2]], ['flame', [0, 2]], ['label', [2, 1]]],
  train: [['platform', [1]], ['arrival', [0, 1, 2]], ['departure', [1]]],
};
function makeShots(t: StudioTemplate): ReviewShot[] {
  return sampleShots[t.id].map(([key, subjectIds], take) => ({
    nodeId: `${t.id}:${key}`, canvasPath: '示例画布', label: t.shots[take]!, take,
    text: t.lines[take]!, note: '', subjectIds, version: 1, camera: 0, missingNodes: [], seconds: [3, 2, 3][take]!,
  }));
}
export function createReviewSession() {
  const template = ref<StudioTemplate>(studioCatalog[0]), candidate = ref<StudioTemplate>(studioCatalog[0]);
  const name = ref<string>(template.value.name), sheet = ref(1), error = ref('');
  const rows = ref(makeShots(template.value)), activeId = ref(rows.value[0]!.nodeId);
  const sourceId = ref(activeId.value), order = ref(rows.value.map(s => s.nodeId));
  const byId = computed(() => new Map(rows.value.map(s => [s.nodeId, s])));
  const current = computed(() => byId.value.get(activeId.value)!);
  const source = computed(() => byId.value.get(sourceId.value)!);
  const sequence = computed(() => order.value.map(id => byId.value.get(id)!));
  function initialControls() {
    return { episode: 0, phase: 0, node: 'text', asset: 1, assetTab: 0, skill: 0, guide: 0, confirmed: false,
      mode: 1, reference: [0,0,0], option: [0,0,0], job: 0, identity: 0, role: 0, team: 0, audience: 0, tool: 0, parameters: [0,0,0] };
  }
  const ui = reactive(initialControls()), batch = ref(rows.value.slice(0,2).map(s=>s.nodeId));
  const missingSubjects = ref<number[]>([]);
  type Stop = {page: number; id: string; source: string};
  const trail = ref<Stop[]>([]);
  function show(n: number) {
    if (![6, 7, 9].includes(sheet.value)) sourceId.value = activeId.value;
    if (n === 6) ui.assetTab = 0;
    error.value = ''; sheet.value = n;
  }
  function open(n: number) { trail.value = []; show(n); }
  function follow(n: number) {
    if (n === sheet.value) return;
    const previous=trail.value.at(-1); if(previous?.page===n && previous.id===activeId.value){back();return;}
    trail.value.push({page:sheet.value,id:activeId.value,source:sourceId.value}); show(n);
  }
  function back() {
    const last = trail.value.pop(); if (!last || !byId.value.has(last.id)) return;
    activeId.value = last.id; sourceId.value = last.source; sheet.value = last.page; error.value = '';
  }
  function story(id = sourceId.value) {
    if (!byId.value.has(id)) { error.value = '镜头引用已失效。'; return; }
    activeId.value = id; open(4);
  }
  function subject(id: number) { ui.asset = id; open(6); }
  function move(id: string, delta: -1 | 1) {
    const index = order.value.indexOf(id), next = index + delta;
    if (index < 0 || next < 0 || next >= order.value.length) return;
    const list = [...order.value]; list.splice(index, 1); list.splice(next, 0, id); order.value = list;
  }
  function useTemplate(t: StudioTemplate) { candidate.value = t; open(2); }
  function commitTemplate(title: string) {
    template.value = candidate.value; name.value = title; rows.value = makeShots(template.value);
    order.value = rows.value.map(s => s.nodeId); activeId.value = sourceId.value = order.value[0]!;
    Object.assign(ui, initialControls(), {identity:ui.identity}); batch.value = order.value.slice(0,2); missingSubjects.value = []; open(3);
  }
  return {sheet, template, candidate, name, error, rows, activeId, current, source, sequence, ui, batch, missingSubjects, open, follow, back, trail, story, subject, move, useTemplate, commitTemplate};
}
export type ReviewSession = ReturnType<typeof createReviewSession>;
