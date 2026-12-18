// Verification-only read-only assertions over the captured evidence snapshots.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const dataDir = process.argv[2];
if (!dataDir) throw new Error("用法：bun verifyPhase2State.ts <data 目录>");

async function json(name: string) {
  return JSON.parse(await readFile(join(dataDir, name), "utf8")) as Record<string, any>;
}

const project = await json("project-final.json");
const plan = await json("creative-plan-final.json");
const renderJob = await json("renderjob-succeeded.json");
const state = await json("acceptance-state-summary.json");
const zip = await json("zip-verification.json");
const exportCheck = await json("export-verification.json");
const proposed = await json("creative-plan-proposed.json");

const planSteps = plan.steps as Record<string, any>[];
const images = planSteps.filter(step => step.action === "generateImage");
const videos = planSteps.filter(step => step.action === "generateVideo");
const shots = [...project.shots].sort((a: any, b: any) => a.order - b.order);
const assets = new Map<string, any>(project.assets.map((asset: any) => [asset.id, asset]));
const shotVideos = shots.map((shot: any) =>
  shot.outputAssetIds.map((id: string) => assets.get(id)).find((asset: any) => asset?.kind === "video" && asset?.origin === "original"));
const editPlan = project.editPlans[0];
const clips = [...editPlan.clips].sort((a: any, b: any) => a.order - b.order);
const derived = project.assets.find((asset: any) => asset.origin === "derived");

const checks = [
  ["proposed plan is not approved before user confirmation", proposed.status === "proposed" && !proposed.approval && proposed.steps.every((step: any) => step.state === "pending")],
  ["creative plan v2 completed all 17 steps", plan.version === 2 && plan.status === "completed" && plan.steps.length === 17 && plan.steps.every((step: any) => step.state === "succeeded")],
  ["three image and three video steps exist", images.length === 3 && videos.length === 3],
  ["each video first-frame step references its same-shot image step", videos.every((video, index) => video.request.firstFrameFromStepId === images[index]!.id)],
  ["project has story, 2 characters, 2 scenes, 3 ordered shots", project.story.title === "风车镇的星灯" && project.characters.length === 2 && project.scenes.length === 2 && shots.length === 3 && shots.map((shot: any) => shot.order).join(",") === "1,2,3"],
  ["each shot has exactly one registered original video output", shots.every((shot: any) => shot.outputAssetIds.length === 1) && shotVideos.every((asset: any) => !!asset)],
  ["project has 3 original assets and 1 derived output asset", project.assets.length === 4 && project.assets.filter((asset: any) => asset.origin === "original").length === 3 && project.assets.filter((asset: any) => asset.origin === "derived").length === 1],
  ["EditPlan revision 2 is approved and succeeded", editPlan.revision === 2 && editPlan.approval?.revision === 2 && editPlan.status === "succeeded" && editPlan.approval.inputs.length === 3],
  ["EditPlan clips follow shot order and point to the three original shot videos", clips.length === 3 && clips.every((clip: any, index: number) => clip.order === index + 1 && clip.assetId === shotVideos[index]!.id)],
  ["UI-edited trim intervals are persisted", clips[0].sourceStartMs === 0 && clips[0].sourceEndMs === 3000 && clips[1].sourceStartMs === 500 && clips[1].sourceEndMs === 3000 && clips[2].sourceStartMs === 0 && clips[2].sourceEndMs === 2500],
  ["renderJob succeeded with 1280x720 30fps and AAC", renderJob.status === "succeeded" && renderJob.output.width === 1280 && renderJob.output.height === 720 && renderJob.output.fps === 30 && renderJob.output.hasAudio === true && renderJob.output.durationMs === 8000],
  ["derived Asset references the three original shot videos", derived?.id === editPlan.outputAssetId && JSON.stringify(derived?.derivedFrom) === JSON.stringify(shotVideos.map((asset: any) => asset.id))],
  ["six media tasks succeeded with loopback mock models", state.mediaTasks.length === 6 && state.mediaTasks.every((task: any) => task.state === "succeeded" && task.providerId === "loopback" && ["mock-image", "mock-video"].includes(task.modelId)) && state.mediaTasks.filter((task: any) => task.mediaType === "video").every((task: any) => task.hasFirstFrame)],
  ["ZIP roundtrip project equals final snapshot and all Asset hashes match", zip.projectJsonIdentical === true && zip.assets.length === 4 && zip.assets.every((asset: any) => asset.match === true)],
  ["ZIP excludes .evideo-render staging entries", zip.stagingEntryCount === 0],
  ["saved MP4, ZIP entry and derived Asset SHA-256 are identical", exportCheck.allHashMatches === true && exportCheck.projectAssetSha256 === exportCheck.savedExportSha256 && exportCheck.projectAssetSha256 === exportCheck.zipEntrySha256],
];

const result = {
  ok: checks.every(([, pass]) => pass),
  passCount: checks.filter(([, pass]) => pass).length,
  total: checks.length,
  checks: checks.map(([name, pass]) => ({ name, pass })),
};
console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exitCode = 1;
