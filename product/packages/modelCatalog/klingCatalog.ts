export const klingImageProfileIds = [
  "klingImage4",
  "klingImage3",
  "klingImage3Omni",
  "klingImageO1",
] as const;

export type KlingImageProfileId = typeof klingImageProfileIds[number];
export const klingVideoProfileIds = [
  "klingVideo45Preview",
  "klingVideo4",
  "klingVideo4Flash",
  "klingVideo3",
  "klingVideo3Omni",
  "klingVideoO1",
] as const;

export type KlingVideoProfileId = typeof klingVideoProfileIds[number];
// klingVideoOmni 没有可执行的目录定义与真实适配器，已从适配器注册表移除；目录只描述真实可执行的 Profile。
export type KlingCatalogProfileId = KlingImageProfileId | KlingVideoProfileId;
export type KlingCatalogCapability = "image" | "video";
export type KlingCatalogStatus = "ready" | "documented";
export type KlingTaskMode = "text" | "image" | "omni" | "imageGeneration";

export type KlingTaskEntry = {
  mode: KlingTaskMode;
  method: "POST";
  path: string;
};

export type KlingImageConstraints = {
  resolutions: readonly string[];
  aspectRatios: readonly string[];
  resultTypes: readonly ("single" | "series")[];
  maxSingle: number;
  maxSeries?: number;
  seriesAuto?: boolean;
  maxReferences: number;
  maxReferenceMB: number;
};

export type KlingVideoConstraints = {
  durations: readonly number[];
  resolutions: readonly string[];
  aspectRatios: readonly string[];
  defaultResolution: string;
  defaultAspectRatio: string;
  defaultDuration: number;
  promptMaxEnglish: number;
  promptMaxNonEnglish: number;
  audioModes: readonly ("native" | "off" | "original")[];
  defaultAudio: "native" | "off" | "original";
  dynamicRanges: readonly ("sdr" | "hdr")[];
  supportsMultiShot: boolean;
  supportsReferenceImages?: boolean;
  supportsReferenceVideos?: boolean;
};

export type KlingCatalogModel = {
  key: string;
  localModelId: string;
  modelId: string;
  displayName: string;
  versionLabel: string;
  capabilityId: KlingCatalogCapability;
  profileId: KlingCatalogProfileId;
  status: KlingCatalogStatus;
  taskEntries: readonly KlingTaskEntry[];
  image?: KlingImageConstraints;
  video?: KlingVideoConstraints;
  sourceUrl: string;
};

const image4Ratios = ["16:9", "9:16", "1:1", "4:3", "3:4", "3:2", "2:3", "21:9", "auto"] as const;
const image3Ratios = ["16:9", "9:16", "1:1", "4:3", "3:4", "3:2", "2:3", "21:9"] as const;
const video45Ratios = ["21:9", "16:9", "4:3", "1:1", "3:4", "9:16", "adaptive"] as const;
const video4Ratios = ["21:9", "16:9", "9:16", "1:1", "4:3", "3:4", "adaptive"] as const;

export const klingCatalogModels = [
  {
    key: "klingImage4",
    localModelId: "kling-image-4.0",
    modelId: "kling-4.0",
    displayName: "Kling Image 4.0",
    versionLabel: "Image 4.0",
    capabilityId: "image",
    profileId: "klingImage4",
    status: "ready",
    taskEntries: [{ mode: "imageGeneration", method: "POST", path: "/image-generation/kling-4.0" }],
    image: {
      resolutions: ["2k", "4k", "8k"],
      aspectRatios: image4Ratios,
      resultTypes: ["single", "series"],
      maxSingle: 9,
      maxSeries: 10,
      seriesAuto: true,
      maxReferences: 10,
      maxReferenceMB: 30,
    },
    sourceUrl: "https://kling.ai/document-api/api/image/4-0/image-generation",
  },
  {
    key: "klingImage3",
    localModelId: "kling-image-3.0",
    modelId: "kling-v3",
    displayName: "Kling Image 3.0",
    versionLabel: "Image 3.0",
    capabilityId: "image",
    profileId: "klingImage3",
    status: "ready",
    taskEntries: [{ mode: "imageGeneration", method: "POST", path: "/image-generation/kling-3.0" }],
    image: {
      resolutions: ["1k", "2k"],
      aspectRatios: image3Ratios,
      resultTypes: ["single"],
      maxSingle: 9,
      maxReferences: 1,
      maxReferenceMB: 10,
    },
    sourceUrl: "https://kling.ai/document-api/api/image/3-0-omni/image-generation",
  },
  {
    key: "klingImage3Omni",
    localModelId: "kling-image-3.0-omni",
    modelId: "kling-v3-omni",
    displayName: "Kling Image 3.0 Omni",
    versionLabel: "Image 3.0 Omni",
    capabilityId: "image",
    profileId: "klingImage3Omni",
    status: "ready",
    taskEntries: [{ mode: "imageGeneration", method: "POST", path: "/image-generation/kling-3.0-omni" }],
    image: {
      resolutions: ["1k", "2k", "4k"],
      aspectRatios: image4Ratios,
      resultTypes: ["single", "series"],
      maxSingle: 9,
      maxSeries: 9,
      seriesAuto: true,
      maxReferences: 10,
      maxReferenceMB: 10,
    },
    sourceUrl: "https://kling.ai/document-api/api/image/3-0-omni/image-omni",
  },
  {
    key: "klingImageO1",
    localModelId: "kling-image-o1",
    modelId: "kling-image-o1",
    displayName: "Kling Image O1",
    versionLabel: "Image O1",
    capabilityId: "image",
    profileId: "klingImageO1",
    status: "ready",
    taskEntries: [{ mode: "imageGeneration", method: "POST", path: "/image-generation/kling-image-o1" }],
    image: {
      resolutions: ["1k", "2k"],
      aspectRatios: image4Ratios,
      resultTypes: ["single"],
      maxSingle: 9,
      maxReferences: 10,
      maxReferenceMB: 10,
    },
    sourceUrl: "https://kling.ai/document-api/api/image/o1/image-generation",
  },
  {
    key: "klingVideo45Preview",
    localModelId: "kling-video-4.5-preview",
    modelId: "kling-4.5-preview",
    displayName: "Kling 4.5 Preview Video",
    versionLabel: "Video 4.5 Preview",
    capabilityId: "video",
    profileId: "klingVideo45Preview",
    status: "ready",
    taskEntries: [
      { mode: "text", method: "POST", path: "/text-to-video/kling-4.5-preview" },
      { mode: "image", method: "POST", path: "/image-to-video/kling-4.5-preview" },
    ],
    video: {
      durations: Array.from({ length: 43 }, (_value, index) => index + 3),
      resolutions: ["480p", "1080p"],
      aspectRatios: video45Ratios,
      defaultResolution: "1080p",
      defaultAspectRatio: "adaptive",
      defaultDuration: 30,
      promptMaxEnglish: 52000,
      promptMaxNonEnglish: 22000,
      audioModes: [],
      defaultAudio: "off",
      dynamicRanges: [],
      supportsMultiShot: false,
      supportsReferenceImages: false,
      supportsReferenceVideos: false,
    },
    sourceUrl: "https://kling.ai/document-api/api/video/4-5-preview/text-to-video",
  },
  {
    key: "klingVideo4",
    localModelId: "kling-video-4.0",
    modelId: "kling-4.0",
    displayName: "Kling 4.0 Video",
    versionLabel: "Video 4.0",
    capabilityId: "video",
    profileId: "klingVideo4",
    status: "ready",
    taskEntries: [
      { mode: "text", method: "POST", path: "/text-to-video/kling-4.0" },
      { mode: "image", method: "POST", path: "/image-to-video/kling-4.0" },
      { mode: "omni", method: "POST", path: "/omni-video/kling-4.0" },
    ],
    video: {
      durations: Array.from({ length: 28 }, (_value, index) => index + 3),
      resolutions: ["720p", "1080p", "4k"],
      aspectRatios: video4Ratios,
      defaultResolution: "1080p",
      defaultAspectRatio: "adaptive",
      defaultDuration: 10,
      promptMaxEnglish: 26000,
      promptMaxNonEnglish: 11000,
      audioModes: ["native", "original"],
      defaultAudio: "native",
      dynamicRanges: ["sdr", "hdr"],
      supportsMultiShot: false,
    },
    sourceUrl: "https://kling.ai/document-api/api/usage-guide/kling-4-0",
  },
  {
    key: "klingVideo4Flash",
    localModelId: "kling-video-4.0-flash",
    modelId: "kling-4.0-flash",
    displayName: "Kling 4.0 Flash Video",
    versionLabel: "Video 4.0 Flash",
    capabilityId: "video",
    profileId: "klingVideo4Flash",
    status: "ready",
    taskEntries: [
      { mode: "text", method: "POST", path: "/text-to-video/kling-4.0-flash" },
      { mode: "image", method: "POST", path: "/image-to-video/kling-4.0-flash" },
      { mode: "omni", method: "POST", path: "/omni-video/kling-4.0-flash" },
    ],
    video: {
      durations: Array.from({ length: 18 }, (_value, index) => index + 3),
      resolutions: ["720p"],
      aspectRatios: video4Ratios,
      defaultResolution: "720p",
      defaultAspectRatio: "adaptive",
      defaultDuration: 10,
      promptMaxEnglish: 26000,
      promptMaxNonEnglish: 11000,
      audioModes: ["native", "original"],
      defaultAudio: "native",
      dynamicRanges: ["sdr"],
      supportsMultiShot: false,
    },
    sourceUrl: "https://kling.ai/document-api/api/video/4-0-flash",
  },
  {
    key: "klingVideo3",
    localModelId: "kling-video-3.0",
    modelId: "kling-v3",
    displayName: "Kling 3.0 Video",
    versionLabel: "Video 3.0",
    capabilityId: "video",
    profileId: "klingVideo3",
    status: "ready",
    taskEntries: [
      { mode: "text", method: "POST", path: "/text-to-video/kling-3.0" },
      { mode: "image", method: "POST", path: "/image-to-video/kling-3.0" },
    ],
    video: {
      durations: Array.from({ length: 13 }, (_value, index) => index + 3),
      resolutions: ["720p", "1080p", "4k"],
      aspectRatios: ["16:9", "9:16", "1:1"],
      defaultResolution: "720p",
      defaultAspectRatio: "16:9",
      defaultDuration: 5,
      promptMaxEnglish: 3072,
      promptMaxNonEnglish: 3072,
      audioModes: ["native", "off"],
      defaultAudio: "off",
      dynamicRanges: ["sdr"],
      supportsMultiShot: true,
    },
    sourceUrl: "https://kling.ai/document-api/api/video/3-0-omni/text-to-video",
  },
  {
    key: "klingVideo3Omni",
    localModelId: "kling-video-3.0-omni",
    modelId: "kling-v3-omni",
    displayName: "Kling 3.0 Omni Video",
    versionLabel: "Video 3.0 Omni",
    capabilityId: "video",
    profileId: "klingVideo3Omni",
    status: "ready",
    taskEntries: [{ mode: "omni", method: "POST", path: "/omni-video/kling-3.0-omni" }],
    video: {
      durations: Array.from({ length: 13 }, (_value, index) => index + 3),
      resolutions: ["720p", "1080p", "4k"],
      aspectRatios: ["16:9", "9:16", "1:1"],
      defaultResolution: "720p",
      defaultAspectRatio: "16:9",
      defaultDuration: 5,
      promptMaxEnglish: 3072,
      promptMaxNonEnglish: 3072,
      audioModes: ["native", "off", "original"],
      defaultAudio: "off",
      dynamicRanges: ["sdr"],
      supportsMultiShot: true,
    },
    sourceUrl: "https://kling.ai/document-api/api/video/3-0-omni/video-omni",
  },
  {
    key: "klingVideoO1",
    localModelId: "kling-video-o1",
    modelId: "kling-video-o1",
    displayName: "Kling Video O1",
    versionLabel: "Video O1",
    capabilityId: "video",
    profileId: "klingVideoO1",
    status: "ready",
    taskEntries: [{ mode: "omni", method: "POST", path: "/omni-video/kling-o1" }],
    video: {
      durations: Array.from({ length: 8 }, (_value, index) => index + 3),
      resolutions: ["720p", "1080p"],
      aspectRatios: ["16:9", "9:16", "1:1"],
      defaultResolution: "720p",
      defaultAspectRatio: "16:9",
      defaultDuration: 5,
      promptMaxEnglish: 2500,
      promptMaxNonEnglish: 2500,
      audioModes: ["original", "off"],
      defaultAudio: "off",
      dynamicRanges: ["sdr"],
      supportsMultiShot: false,
    },
    sourceUrl: "https://kling.ai/document-api/api/video/o1/video-omni",
  },
] as const satisfies readonly KlingCatalogModel[];

export function isKlingImageProfile(value: unknown): value is KlingImageProfileId {
  return typeof value === "string" && klingImageProfileIds.includes(value as KlingImageProfileId);
}

export function isKlingVideoProfile(value: unknown): value is KlingVideoProfileId {
  return typeof value === "string" && klingVideoProfileIds.includes(value as KlingVideoProfileId);
}

export function klingCatalogModelByKey(key: string) {
  return klingCatalogModels.find(model => model.key === key);
}

export function klingCatalogModelByLocalId(localModelId: string) {
  return klingCatalogModels.find(model => model.localModelId === localModelId);
}

export function klingCatalogModelByProfile(profileId: string, capabilityId?: KlingCatalogCapability) {
  return klingCatalogModels.find(model => model.profileId === profileId
    && (!capabilityId || model.capabilityId === capabilityId));
}

export function klingReadyCatalogModels() {
  return klingCatalogModels.filter(model => model.status === "ready");
}

export function klingImageConstraints(profileId: string) {
  const model = klingCatalogModelByProfile(profileId, "image");
  return model && "image" in model ? model.image : undefined;
}

export function klingVideoConstraints(profileId: string): KlingVideoConstraints | undefined {
  const model = klingCatalogModelByProfile(profileId, "video");
  return model && "video" in model ? model.video : undefined;
}

export function klingTaskPath(model: KlingCatalogModel, mode: KlingTaskMode) {
  return model.taskEntries.find(entry => entry.mode === mode)?.path;
}
