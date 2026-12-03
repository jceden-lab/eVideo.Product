import { IconClipboardList, IconFileText, IconUsers, IconGitCompare, IconCamera } from '@tabler/icons-vue';
import type { StudioShot } from './studioCatalog';
export const shotDeskPages = {
  handoff: { label:'剧集交接', caption:'PRODUCTION HANDOFF', icon:IconClipboardList },
  story: { label:'故事板', caption:'STORYBOARD', icon:IconFileText },
  subjects: { label:'主体档案', caption:'SUBJECT LIBRARY', icon:IconUsers },
  versions: { label:'版本对照', caption:'VERSION ROOM', icon:IconGitCompare },
  camera: { label:'机位与白模', caption:'CAMERA BLOCKING', icon:IconCamera },
};
export type ShotDeskPage = keyof typeof shotDeskPages;
export const isShotDeskPage = (value:string): value is ShotDeskPage => Object.hasOwn(shotDeskPages,value);
export type HandoffPosition = {episodeId:string; phase:number; target:string};
export type ShotDeskPosition = {page:ShotDeskPage; shot?:StudioShot; handoff?:HandoffPosition; fromHandoff:boolean; subjectOrigin?:StudioShot; subjectId?:string};
