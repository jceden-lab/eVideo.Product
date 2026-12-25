import type { MediaModel } from "../toolScaffold/src/runtime";
import type { Catalog, MediaAdapter } from "./catalog";
import { createExecutionSnapshot, type CatalogSnapshotV2 } from "./catalogV2";
import type { BuildScope, ProfileId } from "./protocolRegistryA1";

// Only a host that supplies the matching static implementation can project an executable row.
const videoModes = ["text", "singleImage", "endFrameOptional", "startEndRequired", ["imageReference:4", "videoReference:2", "audioReference:2"]];
const motionRule = { type: "select", field: "motion", title: "模拟运动幅度", value: "normal", options: [{ label: "适中", value: "normal" }, { label: "轻微", value: "gentle" }] };
const imageCountRule = { type: "inputNumber", field: "n", title: "生成数量", value: 1, props: { min: 1, max: 9, step: 1, stepStrictly: true } };
const imageWatermarkRule = { type: "switch", field: "watermark", title: "同时生成水印版本", value: false };
const imageSeriesRule = {
  type: "select",
  field: "resultType",
  title: "输出模式",
  value: "single",
  options: [{ label: "单张/独立图片", value: "single" }, { label: "连续系列", value: "series" }],
};
type MediaProfileKey =
  | MediaAdapter
  | "kling-video-4.5-preview"
  | "kling-image-4.0"
  | "kling-image-3.0"
  | "kling-image-3.0-omni"
  | "kling-image-o1"
  | "kling-video-4.0"
  | "kling-video-4.0-flash"
  | "kling-video-3.0"
  | "kling-video-3.0-omni"
  | "kling-video-o1"
  | "happywan-video"
  | "happywan-prime-video";
type MediaProfile = Pick<MediaModel, "type" | "mode" | "imageSizes" | "imageRatios" | "durationResolutionMap" | "audio" | "rules">;
export const localMediaProfiles = {
  "loopback-image": { type: "image", mode: ["text", "singleImage", "multiReference"], imageSizes: ["1K", "2K"], imageRatios: ["1:1", "16:9", "9:16"], rules: [] },
  "loopback-video": { type: "video", mode: videoModes, durationResolutionMap: [{ duration: [4, 6], resolution: ["720p"] }, { duration: [4], resolution: ["1080p"] }], audio: "optional", rules: [motionRule] },
  "kling-video-4.5-preview": {
    type: "video",
    mode: ["text", "endFrameOptional", "startEndRequired"],
    durationResolutionMap: [{ duration: Array.from({ length: 43 }, (_value, index) => index + 3), resolution: ["480p", "1080p"] }],
    audio: false,
    rules: [{ type: "switch", field: "watermark", title: "同时生成水印版本", value: false }],
  },
  "kling-video-omni": {
    type: "video",
    mode: ["text", "singleImage", "endFrameOptional", "startEndRequired", ["imageReference:10", "videoReference:5"]],
    durationResolutionMap: [
      { duration: Array.from({ length: 28 }, (_value, index) => index + 3), resolution: ["720p", "1080p", "4k"] },
    ],
    audio: "optional",
    rules: [
      { type: "select", field: "aspectRatio", title: "画面比例", value: "adaptive", options: [
        { label: "自适应", value: "adaptive" }, { label: "21:9", value: "21:9" }, { label: "16:9", value: "16:9" },
        { label: "9:16", value: "9:16" }, { label: "1:1", value: "1:1" }, { label: "4:3", value: "4:3" }, { label: "3:4", value: "3:4" },
      ] },
      { type: "select", field: "dynamicRange", title: "动态范围", value: "sdr", options: [{ label: "SDR", value: "sdr" }, { label: "HDR", value: "hdr" }] },
      { type: "switch", field: "watermark", title: "同时生成水印版本", value: false },
    ],
  },
  "kling-image-4.0": {
    type: "image",
    mode: ["text", "singleImage", "multiReference"],
    imageSizes: ["2k", "4k", "8k"],
    imageRatios: ["16:9", "9:16", "1:1", "4:3", "3:4", "3:2", "2:3", "21:9", "auto"],
    rules: [imageSeriesRule, imageCountRule, {
      type: "inputNumber",
      field: "seriesAmount",
      title: "系列图片数",
      value: 4,
      props: { min: 2, max: 10, step: 1, stepStrictly: true },
    }, imageWatermarkRule],
  },
  "kling-image-3.0": {
    type: "image",
    mode: ["text", "singleImage", "multiReference"],
    imageSizes: ["1k", "2k"],
    imageRatios: ["16:9", "9:16", "1:1", "4:3", "3:4", "3:2", "2:3", "21:9"],
    rules: [imageCountRule, imageWatermarkRule],
  },
  "kling-image-3.0-omni": {
    type: "image",
    mode: ["text", "singleImage", "multiReference"],
    imageSizes: ["1k", "2k", "4k"],
    imageRatios: ["16:9", "9:16", "1:1", "4:3", "3:4", "3:2", "2:3", "21:9", "auto"],
    rules: [imageSeriesRule, imageCountRule, {
      type: "inputNumber",
      field: "seriesAmount",
      title: "系列图片数",
      value: 4,
      props: { min: 2, max: 9, step: 1, stepStrictly: true },
    }, imageWatermarkRule],
  },
  "kling-image-o1": {
    type: "image",
    mode: ["text", "singleImage", "multiReference"],
    imageSizes: ["1k", "2k"],
    imageRatios: ["16:9", "9:16", "1:1", "4:3", "3:4", "3:2", "2:3", "21:9", "auto"],
    rules: [imageCountRule, imageWatermarkRule],
  },
  "kling-video-4.0": {
    type: "video",
    mode: videoModes,
    durationResolutionMap: [{ duration: Array.from({ length: 28 }, (_value, index) => index + 3), resolution: ["720p", "1080p", "4k"] }],
    audio: "optional",
    rules: [
      { type: "select", field: "aspectRatio", title: "画面比例", value: "adaptive", options: [
        { label: "自适应", value: "adaptive" }, { label: "21:9", value: "21:9" }, { label: "16:9", value: "16:9" },
        { label: "9:16", value: "9:16" }, { label: "1:1", value: "1:1" }, { label: "4:3", value: "4:3" }, { label: "3:4", value: "3:4" },
      ] },
      { type: "select", field: "dynamicRange", title: "动态范围", value: "sdr", options: [{ label: "SDR", value: "sdr" }, { label: "HDR", value: "hdr" }] },
      { type: "switch", field: "watermark", title: "同时生成水印版本", value: false },
    ],
  },
  "kling-video-4.0-flash": {
    type: "video",
    mode: videoModes,
    durationResolutionMap: [{ duration: Array.from({ length: 18 }, (_value, index) => index + 3), resolution: ["720p"] }],
    audio: "optional",
    rules: [
      { type: "select", field: "aspectRatio", title: "画面比例", value: "adaptive", options: [
        { label: "自适应", value: "adaptive" }, { label: "21:9", value: "21:9" }, { label: "16:9", value: "16:9" },
        { label: "9:16", value: "9:16" }, { label: "1:1", value: "1:1" }, { label: "4:3", value: "4:3" }, { label: "3:4", value: "3:4" },
      ] },
      { type: "switch", field: "watermark", title: "同时生成水印版本", value: false },
    ],
  },
  "kling-video-3.0": {
    type: "video",
    mode: videoModes,
    durationResolutionMap: [{ duration: Array.from({ length: 13 }, (_value, index) => index + 3), resolution: ["720p", "1080p", "4k"] }],
    audio: "optional",
    rules: [
      { type: "select", field: "aspectRatio", title: "画面比例", value: "16:9", options: [
        { label: "16:9", value: "16:9" }, { label: "9:16", value: "9:16" }, { label: "1:1", value: "1:1" },
      ] },
      { type: "switch", field: "multiShot", title: "多镜头输出", value: true },
      { type: "switch", field: "watermark", title: "同时生成水印版本", value: false },
    ],
  },
  "kling-video-3.0-omni": {
    type: "video",
    mode: videoModes,
    durationResolutionMap: [{ duration: Array.from({ length: 13 }, (_value, index) => index + 3), resolution: ["720p", "1080p", "4k"] }],
    audio: "optional",
    rules: [
      { type: "select", field: "aspectRatio", title: "画面比例", value: "16:9", options: [
        { label: "16:9", value: "16:9" }, { label: "9:16", value: "9:16" }, { label: "1:1", value: "1:1" },
      ] },
      { type: "switch", field: "multiShot", title: "多镜头输出", value: true },
      { type: "switch", field: "watermark", title: "同时生成水印版本", value: false },
    ],
  },
  "kling-video-o1": {
    type: "video",
    mode: videoModes,
    durationResolutionMap: [{ duration: [3, 4, 5, 6, 7, 8, 9, 10], resolution: ["720p", "1080p"] }],
    audio: "optional",
    rules: [
      { type: "select", field: "aspectRatio", title: "画面比例", value: "16:9", options: [
        { label: "16:9", value: "16:9" }, { label: "9:16", value: "9:16" }, { label: "1:1", value: "1:1" },
      ] },
      { type: "switch", field: "watermark", title: "同时生成水印版本", value: false },
    ],
  },
  // HappyWan / HappyWan Prime：OpenAI Videos 协议（POST /v1/videos、GET /v1/videos/{id}、/content）。
  // 上游只接受公网可访问的素材 URL，不支持 remix；编辑/延长通过 reference_video 素材完成。
  "happywan-video": {
    type: "video",
    mode: ["text", "singleImage", "endFrameOptional", "startEndRequired", ["imageReference:10", "videoReference:5", "audioReference:5"]],
    durationResolutionMap: [
      { duration: Array.from({ length: 15 }, (_value, index) => index + 1), resolution: ["480P", "720P", "1080P"] },
    ],
    audio: "optional",
    rules: [
      { type: "select", field: "aspectRatio", title: "画面比例", value: "16:9", options: [
        { label: "16:9", value: "16:9" }, { label: "9:16", value: "9:16" }, { label: "1:1", value: "1:1" },
        { label: "4:3", value: "4:3" }, { label: "3:4", value: "3:4" }, { label: "自适应（编辑/延长）", value: "adaptive" },
      ] },
      { type: "switch", field: "watermark", title: "添加水印", value: false },
      { type: "switch", field: "promptExtend", title: "开启提示词改写", value: false },
    ],
  },
  "happywan-prime-video": {
    type: "video",
    mode: ["text", "singleImage", "endFrameOptional", "startEndRequired", ["imageReference:10", "videoReference:5", "audioReference:5"]],
    durationResolutionMap: [
      { duration: Array.from({ length: 15 }, (_value, index) => index + 1), resolution: ["480P", "720P", "1080P"] },
    ],
    audio: "optional",
    rules: [
      { type: "select", field: "aspectRatio", title: "画面比例", value: "16:9", options: [
        { label: "16:9", value: "16:9" }, { label: "9:16", value: "9:16" }, { label: "1:1", value: "1:1" },
        { label: "4:3", value: "4:3" }, { label: "3:4", value: "3:4" }, { label: "自适应（编辑/延长）", value: "adaptive" },
      ] },
      { type: "switch", field: "watermark", title: "添加水印", value: false },
      { type: "switch", field: "promptExtend", title: "开启提示词改写", value: false },
    ],
  },
} satisfies Record<MediaProfileKey, MediaProfile>;

export function projectLocalMedia(catalog: Catalog, adapters: ReadonlySet<MediaAdapter>) {
  return catalog.providers.filter(provider => provider.enabled).flatMap(provider => provider.models.flatMap(model => {
    if (!model.enabled || !model.adapter || !adapters.has(model.adapter)) return [];
    const profile = localMediaProfiles[model.adapter];
    if (!model.capabilities.includes(profile.type)) return [];
    return [{ adapter: model.adapter, model: { ...profile, providerId: provider.id, providerLabel: provider.name, modelId: model.id, label: model.name || model.id } satisfies MediaModel }];
  }));
}

const adapterProfiles = {
  klingVideo: "kling-video-4.0",
  klingImage: "kling-image-4.0",
  klingVideo4: "kling-video-4.0",
  klingVideo4Flash: "kling-video-4.0-flash",
  klingVideo3: "kling-video-3.0",
  klingVideo3Omni: "kling-video-3.0-omni",
  klingVideoO1: "kling-video-o1",
  happywanVideo: "happywan-video",
  loopbackImage: "loopback-image",
  loopbackVideo: "loopback-video",
} as const satisfies Record<string, MediaProfileKey>;

const profileMediaProfiles = {
  klingVideo45Preview: "kling-video-4.5-preview",
  klingVideo4: "kling-video-4.0",
  klingVideo4Flash: "kling-video-4.0-flash",
  klingVideo3: "kling-video-3.0",
  klingVideo3Omni: "kling-video-3.0-omni",
  klingVideoO1: "kling-video-o1",
  klingImage4: "kling-image-4.0",
  klingImage3: "kling-image-3.0",
  klingImage3Omni: "kling-image-3.0-omni",
  klingImageO1: "kling-image-o1",
  happywan: "happywan-video",
  "happywan-prime": "happywan-prime-video",
  loopbackImage: "loopback-image",
  loopbackVideo: "loopback-video",
} as const satisfies Record<ProfileId, MediaProfileKey>;

export function projectLocalMediaV2(
  snapshot: CatalogSnapshotV2,
  buildScope: BuildScope,
  executionKinds: ReadonlySet<"real" | "synthetic">,
) {
  return snapshot.catalog.connections.flatMap(connection => {
    if (!connection.enabled || connection.archivedAt != null) return [];
    return snapshot.catalog.models.flatMap(model => {
      if (model.connectionId !== connection.id || !model.enabled || model.archivedAt != null) return [];
      return model.capabilities.flatMap(capability => {
        if (capability.id !== "image" && capability.id !== "video") return [];
        let execution;
        try {
          execution = createExecutionSnapshot(snapshot.catalog, {
            connectionId: connection.id,
            modelId: model.id,
            capabilityId: capability.id,
            buildScope,
          });
        } catch {
          return [];
        }
        if (!executionKinds.has(execution.executionKind)) return [];
        const profileId = execution.profile
          ? profileMediaProfiles[execution.profile.id]
          : adapterProfiles[execution.adapterId as keyof typeof adapterProfiles];
        const profile = profileId ? localMediaProfiles[profileId] : undefined;
        if (!profile) return [];
        return [{
          connection,
          model,
          adapterId: execution.adapterId,
          executionKind: execution.executionKind,
          mediaModel: {
            ...profile,
            providerId: connection.id,
            providerLabel: connection.name,
            modelId: model.id,
            label: model.displayName || model.id,
          } satisfies MediaModel,
        }];
      });
    });
  });
}
