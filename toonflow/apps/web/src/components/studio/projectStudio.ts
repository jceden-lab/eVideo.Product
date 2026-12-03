import axios from 'axios';
import { shallowRef } from 'vue';
import useWorkspaceFiles, { type TextSnapshot } from '@/lib/workspaceFiles';
import { shotKey, subjectKinds, type StudioShot } from './studioCatalog';

import { productionPhases, type PhaseId } from './productionPhases';

export type SubjectKind = typeof subjectKinds[number];
export type ProjectSubject = { id: string; name: string; kind: SubjectKind; image?: string };
export type ShotVersion = { id: string; source: string; digest: string };
type Handoff = Pick<StudioShot, 'canvasPath' | 'nodeId'> & { note: string };
export type ProjectEpisode = { id: string; name: string; handoffs: Partial<Record<PhaseId, Handoff>> };
export type ShotRecord = StudioShot & { episodeId?: string; subjectIds: string[]; versions: ShotVersion[]; adopted: string | null };
type Index = { format: 'eVideoStudio/1'; subjects: ProjectSubject[]; shots: ShotRecord[]; episodes?: ProjectEpisode[] };
const folder = 'eVideoStudio', indexName = 'index.json', indexPath = `${folder}/${indexName}`;
export const emptyIndex = (): Index => ({ format: 'eVideoStudio/1', subjects: [], shots: [] });
const uuid = (s: unknown) => typeof s === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s);
const distinct = (values: string[]) => new Set(values).size === values.length;
export const safePath = (p: unknown): p is string => typeof p === 'string' && p.length <= 4096 && p.split('/').every(part => !!part && !/[<>:"|?*\\\x00-\x1f]|[. ]$/.test(part) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part));
export const sourceImage = (p: unknown): p is string => safePath(p) && !p.split('/').some(part => part.startsWith('.')) && p.split('/')[0]!.toLowerCase() !== folder.toLowerCase() && /\.(png|jpe?g|webp)$/i.test(p);
const snapshotName = (v: ShotVersion) => `${v.id}.${v.source.split('.').at(-1)!.toLowerCase()}`;
export const snapshotPath = (v: ShotVersion) => `${folder}/${snapshotName(v)}`;
export function parseIndex(text: string): Index {
  const invalid = () => new Error('项目主体与版本索引损坏或格式不受支持。未覆盖文件。');
  let data: Index;
  try { data = JSON.parse(text) as Index; } catch { throw invalid(); }
  if (data?.format !== 'eVideoStudio/1' || !Array.isArray(data.subjects) || !Array.isArray(data.shots)) throw invalid();
  for (const subject of data.subjects) {
    if (!subject || !uuid(subject.id) || typeof subject.name !== 'string' || !subject.name.trim() || !subjectKinds.includes(subject.kind)
        || (subject.image !== undefined && !sourceImage(subject.image))) throw invalid();
  }
  const ids = new Set(data.subjects.map(s => s.id));
  if (ids.size !== data.subjects.length) throw invalid();
  const versionIds = new Set<string>();
  for (const shot of data.shots) {
    if (!shot || !safePath(shot.canvasPath) || typeof shot.nodeId !== 'string' || !shot.nodeId || /[\\/\0]/.test(shot.nodeId)
        || typeof shot.label !== 'string' || !Array.isArray(shot.subjectIds) || !distinct(shot.subjectIds)
        || !shot.subjectIds.every(id => ids.has(id)) || !Array.isArray(shot.versions)) throw invalid();
    for (const v of shot.versions) {
      if (!v || !uuid(v.id) || versionIds.has(v.id) || !sourceImage(v.source) || typeof v.digest !== 'string' || !/^[a-f0-9]{64}$/.test(v.digest)) throw invalid();
      versionIds.add(v.id);
    }
    if (shot.adopted !== null && !shot.versions.some(v => v.id === shot.adopted)) throw invalid();
  }
  const shotKeys = new Set(data.shots.map(shotKey));
  if (shotKeys.size !== data.shots.length || (data.episodes !== undefined && !Array.isArray(data.episodes))) throw invalid();
  const episodeIds = new Set<string>();
  for (const episode of data.episodes ?? []) {
    if (!episode || !uuid(episode.id) || episodeIds.has(episode.id) || typeof episode.name !== 'string' || !episode.name.trim()
        || !episode.handoffs || typeof episode.handoffs !== 'object' || Array.isArray(episode.handoffs)) throw invalid();
    episodeIds.add(episode.id);
    for (const [phase, record] of Object.entries(episode.handoffs)) {
      if (!productionPhases.some(p => p.id === phase) || !record || !safePath(record.canvasPath) || typeof record.nodeId !== 'string'
          || !shotKeys.has(shotKey(record)) || typeof record.note !== 'string') throw invalid();
    }
  }
  if (data.shots.some(s => s.episodeId !== undefined && !episodeIds.has(s.episodeId))) throw invalid();
  return data;
}
async function digest(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2, '0')).join('');
}
export async function readProjectImage(directory: string, path: string, expected?: string) {
  const bytes = await useWorkspaceFiles(directory).read(path), head = new Uint8Array(bytes, 0, Math.min(12, bytes.byteLength));
  const signature = String.fromCharCode(...head);
  const type = signature.startsWith('\x89PNG\r\n\x1a\n') ? 'image/png' : signature.startsWith('\xff\xd8\xff') ? 'image/jpeg' : signature.startsWith('RIFF') && signature.slice(8) === 'WEBP' ? 'image/webp' : '';
  if (!type) throw new Error('图片不是受支持的 PNG、JPEG 或 WebP。');
  const blob = new Blob([bytes], { type });
  const bitmap = await createImageBitmap(blob).catch(() => { throw new Error('图片损坏，无法解码。'); });
  bitmap.close();
  const hash = await digest(bytes);
  if (expected && hash !== expected) throw new Error('快照内容已改变。');
  return { blob, hash };
}
export function studioError(error: unknown) {
  if (axios.isAxiosError(error)) return error.response?.data?.message || error.message;
  return error instanceof Error ? error.message : '项目文件操作失败';
}
export function createProjectStudio(directory: string) {
  const files = useWorkspaceFiles(directory), data = shallowRef(emptyIndex());
  let revision: Pick<TextSnapshot, 'revision' | 'encoding'> | undefined;
  const ready = shallowRef(false);
  async function read() {
    ready.value = false;
    const entry = (await files.list()).entries.find(e => e.name.toLowerCase() === folder.toLowerCase());
    if (entry) {
      if (entry.type !== 'directory' || !(await files.list(folder)).entries.some(e => e.type === 'file' && e.name.toLowerCase() === indexName)) throw new Error('eVideoStudio 名称已占用或索引缺失；原内容不会被覆盖。');
      const snapshot = await files.readTextSnapshot(indexPath);
      data.value = parseIndex(snapshot.text);
      revision = { revision: snapshot.revision, encoding: snapshot.encoding };
    } else { data.value = emptyIndex(); revision = undefined; }
    ready.value = true;
  }
  async function save(edit: (next: Index) => void, image?: { version: ShotVersion; blob: Blob }) {
    if (!ready.value) throw new Error('请先重新读取项目索引。');
    const next = structuredClone(data.value); edit(next);
    const text = JSON.stringify(next, null, 2) + '\n'; parseIndex(text);
    const base = revision, target = base ? folder : `.eVideoStudioDraft${crypto.randomUUID()}`;
    let retained = '';
    try {
      if (!base) { await files.mkdir(target); retained = target; }
      if (image) {
        const path = `${target}/${snapshotName(image.version)}`;
        await files.write(path, image.blob, true); retained ||= path;
      }
      if (base) revision = { ...base, revision: await files.writeTextSnapshot(indexPath, text, base) };
      else {
        const initialRevision = await digest(new TextEncoder().encode(text).buffer);
        await files.write(`${target}/${indexName}`, text, true);
        await files.rename(target, folder);
        revision = { revision: initialRevision, encoding: 'utf-8' };
      }
      data.value = next;
    } catch (error) {
      // 不删除未登记的快照或暂存目录；下一次操作先让用户核对磁盘版本。
      ready.value = false;
      throw new Error(`${studioError(error)}。请重新读取索引后核对再试。${retained ? `可核对保留文件：${retained}` : ''}`);
    }
  }
  function editShot(next: Index, shot: StudioShot) {
    let row = next.shots.find(s => shotKey(s) === shotKey(shot));
    if (!row) { row = { canvasPath: shot.canvasPath, nodeId: shot.nodeId, label: shot.label, subjectIds: [], versions: [], adopted: null }; next.shots.push(row); }
    row.label = shot.label; return row;
  }
  async function createSubject(shot: StudioShot, name: string, kind: SubjectKind) {
    name = name.trim(); if (!name || name.length > 120 || !subjectKinds.includes(kind)) throw new Error('请选择类别并输入 1–120 字的主体名称。');
    const id = crypto.randomUUID();
    await save(next => { next.subjects.push({ id, name, kind }); editShot(next, shot).subjectIds.push(id); });
    return id;
  }
  async function setReference(shot: StudioShot, id: string, linked: boolean) {
    await save(next => {
      if (!next.subjects.some(s => s.id === id)) throw new Error('主体已失效，请刷新。');
      const row = editShot(next, shot);
      row.subjectIds = row.subjectIds.filter(value => value !== id); if (linked) row.subjectIds.push(id);
    });
  }
  async function setImage(id: string, path: string) {
    if (!sourceImage(path)) throw new Error('请选择当前项目内的图片。');
    await readProjectImage(directory, path);
    await save(next => { const subject = next.subjects.find(s => s.id === id); if (!subject) throw new Error('主体已失效'); subject.image = path; });
  }
  async function addVersion(shot: StudioShot, path: string) {
    if (!sourceImage(path)) throw new Error('请选择当前项目内的图片。');
    const { blob, hash } = await readProjectImage(directory, path);
    const version = { id: crypto.randomUUID(), source: path, digest: hash };
    await save(next => editShot(next, shot).versions.push(version), { version, blob }); return version.id;
  }
  async function adopt(shot: StudioShot, version: ShotVersion) {
    await readProjectImage(directory, snapshotPath(version), version.digest);
    await save(next => { editShot(next, shot).adopted = version.id; });
  }
  async function createEpisode(title: string) {
    const name = title.trim(), id = crypto.randomUUID();
    if (!name || name.length > 80) throw new Error('请输入 1–80 字的集名。');
    await save(next => {
      const episodes = next.episodes ??= [];
      if (episodes.some(e => e.name === name)) throw new Error('项目中已有同名剧集。');
      episodes.push({ id, name, handoffs: {} });
    });
    return id;
  }
  async function assignShot(episodeId: string, shot: StudioShot, attach: boolean) {
    await save(next => {
      if (!next.episodes?.some(e => e.id === episodeId)) throw new Error('剧集不存在，请重新读取。');
      const row = editShot(next, shot);
      if (attach) {
        if (row.episodeId) throw new Error('镜头已有剧集归属，请先从原集移出。');
        row.episodeId = episodeId;
      } else {
        if (row.episodeId !== episodeId) throw new Error('该镜头已不属于本集。');
        // 只解除归属，保留原集交接记录作为来路，不把交接说明转给另一集。
        delete row.episodeId;
      }
    });
  }
  async function saveHandoff(episodeId: string, phase: PhaseId, shot: StudioShot, note: string) {
    if (note.length > 2000) throw new Error('交接说明不能超过 2000 字。');
    await save(next => {
      const episode = next.episodes?.find(e => e.id === episodeId);
      const row = next.shots.find(s => shotKey(s) === shotKey(shot));
      if (!episode || row?.episodeId !== episodeId) throw new Error('只能交接当前集内的镜头。');
      episode.handoffs[phase] = { canvasPath: shot.canvasPath, nodeId: shot.nodeId, note: note.trim() };
    });
  }
  return { data, ready, read, createEpisode, assignShot, saveHandoff, createSubject, setReference, setImage, addVersion, adopt };
}
