import { createHash } from "node:crypto";
import { join } from "node:path";
import { readFile } from "@toonflow/file";
import { parseFrontmatter } from "@earendil-works/pi-coding-agent";
import { z } from "zod";
import { loadAgentSkills } from "@/agent/skills";
import { isWithin } from "@/utils/workspace/files";

const modelIdSchema = z.string().trim().min(1).max(128).regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/);
const promptSkillMetadataSchema = z.object({
  models: z.array(modelIdSchema).min(1).max(64),
  modes: z.array(z.enum(["image", "video"])).min(1).max(2).optional(),
  version: z.union([z.string(), z.number()]).optional(),
  vendor: z.string().trim().min(1).max(64).optional(),
});

export type CreativePromptSkillMode = "image" | "video";
export type CreativePromptSkill = {
  name: string;
  description: string;
  scope: "workspace" | "global";
  models: string[];
  modes: CreativePromptSkillMode[];
  vendor?: string;
  version?: string;
  sha256: string;
};

function skillScope(cwd: string, filePath: string): "workspace" | "global" {
  return isWithin(join(cwd, "skill"), filePath) ? "workspace" : "global";
}

function metadataOf(frontmatter: Record<string, unknown>) {
  const metadata = frontmatter.metadata;
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return undefined;
  const parsed = promptSkillMetadataSchema.safeParse(metadata);
  if (!parsed.success) return undefined;
  const version = parsed.data.version === undefined ? undefined : String(parsed.data.version).trim().slice(0, 64) || undefined;
  return {
    models: [...new Set(parsed.data.models.map(item => item.trim()))],
    modes: [...new Set(parsed.data.modes ?? [])] as CreativePromptSkillMode[],
    ...(version ? { version } : {}),
    ...(parsed.data.vendor ? { vendor: parsed.data.vendor } : {}),
  };
}

// ACT: 提示词规范就是现有 Skill 的 SKILL.md，只在 metadata.models 中声明适用模型；不建立第二套存储或引擎。
export async function listCreativePromptSkills(cwd: string): Promise<CreativePromptSkill[]> {
  const skills = loadAgentSkills(cwd).skills.slice().sort((left, right) => left.name.localeCompare(right.name));
  const result: CreativePromptSkill[] = [];
  for (const skill of skills) {
    let bytes: Buffer;
    try { bytes = await readFile(skill.filePath); } catch { continue; }
    let frontmatter: Record<string, unknown>;
    try { frontmatter = parseFrontmatter(bytes.toString("utf8")).frontmatter; } catch { continue; }
    const metadata = metadataOf(frontmatter);
    if (!metadata) continue;
    result.push({
      name: skill.name,
      description: skill.description,
      scope: skillScope(cwd, skill.filePath),
      models: metadata.models,
      modes: metadata.modes,
      ...(metadata.vendor ? { vendor: metadata.vendor } : {}),
      ...(metadata.version ? { version: metadata.version } : {}),
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
  }
  return result;
}

function appliesTo(skill: CreativePromptSkill, modelId: string, capability?: CreativePromptSkillMode) {
  return skill.models.includes(modelId) && (!capability || !skill.modes.length || skill.modes.includes(capability));
}

export async function findCreativePromptSkills(cwd: string, modelId: string, capability?: CreativePromptSkillMode) {
  return (await listCreativePromptSkills(cwd)).filter(skill => appliesTo(skill, modelId, capability));
}

export async function resolveCreativePromptSkill(cwd: string, name: string, target: { modelId: string; capability: CreativePromptSkillMode }) {
  const skills = await listCreativePromptSkills(cwd);
  const skill = skills.find(item => item.name === name);
  if (!skill) throw Object.assign(new Error(`提示词规范不存在、未启用或未声明 metadata.models：${name}`), { status: 400 });
  if (!appliesTo(skill, target.modelId, target.capability)) {
    throw Object.assign(new Error(`提示词规范 ${name} 不适用于模型 ${target.modelId} 的${target.capability === "image" ? "图片" : "视频"}生成`), { status: 400 });
  }
  return skill;
}
