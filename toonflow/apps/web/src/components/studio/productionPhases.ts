export const productionPhases = [
  { id: 'script', label: '剧本', owner: '分镜师', task: '逐镜核对正文与动作，再开始视觉设计。', action: '进入故事板', page: 4 },
  { id: 'subjects', label: '主体', owner: '美术', task: '核对反复出现的主体及其来源。', action: '核对主体引用', page: 6 },
  { id: 'versions', label: '分镜', owner: '导演', task: '比较构图，确定本镜采用的版本。', action: '比较本镜版本', page: 7 },
  { id: 'preview', label: '预演', owner: '剪辑师', task: '检查时长、顺序与采用版本。', action: '核对时间线', page: 9 },
] as const;
export type PhaseId = typeof productionPhases[number]['id'];
