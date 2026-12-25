// HappyWan / HappyWan Prime 视频模型目录（OpenAI Videos 协议：POST /v1/videos、GET /v1/videos/{id}、
// GET /v1/videos/{id}/content）。目录只描述产品侧已确认可用的模型与参数边界，不包含任何示例地址、
// 示例 Key 或测试地址；生产 Endpoint 由用户在模型连接中自行填写。

export const happywanProfileIds = ["happywan", "happywan-prime"] as const;
export type HappywanProfileId = typeof happywanProfileIds[number];

export type HappywanVideoConstraints = {
  /** 输出分辨率档位（上游使用大写 P）。 */
  resolutions: readonly string[];
  /** 文生视频 / 图生视频 / 参考生视频可用比例。 */
  aspectRatios: readonly string[];
  /** 编辑、延长（带 reference_video）额外允许自适应比例。 */
  editAspectRatios: readonly string[];
  defaultResolution: string;
  defaultAspectRatio: string;
  defaultSeconds: number;
  minSeconds: number;
  maxSeconds: number;
  /** 编辑/延长场景可传 -1 表示输出时长跟随输入视频。 */
  followInputSeconds: -1;
  maxReferenceImages: number;
  maxReferenceVideos: number;
  maxReferenceAudios: number;
  maxFiles: number;
  maxLinks: number;
  maxPromptChars: number;
};

export type HappywanCatalogModel = {
  key: string;
  localModelId: string;
  remoteModelId: string;
  displayName: string;
  versionLabel: string;
  capabilityId: "video";
  profileId: HappywanProfileId;
  video: HappywanVideoConstraints;
};

const sharedConstraints = {
  resolutions: ["480P", "720P", "1080P"],
  aspectRatios: ["16:9", "9:16", "1:1", "4:3", "3:4"],
  editAspectRatios: ["adaptive", "16:9", "9:16", "1:1", "4:3", "3:4"],
  defaultResolution: "720P",
  defaultAspectRatio: "16:9",
  defaultSeconds: 5,
  minSeconds: 1,
  maxSeconds: 15,
  followInputSeconds: -1,
  maxReferenceImages: 10,
  maxReferenceVideos: 5,
  maxReferenceAudios: 5,
  maxFiles: 1,
  maxLinks: 1,
  maxPromptChars: 8000,
} as const satisfies HappywanVideoConstraints;

export const happywanCatalogModels = [
  {
    key: "happywan",
    localModelId: "happywan",
    remoteModelId: "happywan",
    displayName: "HappyWan Video",
    versionLabel: "HappyWan",
    capabilityId: "video",
    profileId: "happywan",
    video: sharedConstraints,
  },
  {
    key: "happywan-prime",
    localModelId: "happywan-prime",
    remoteModelId: "happywan-prime",
    displayName: "HappyWan Prime Video",
    versionLabel: "HappyWan Prime",
    capabilityId: "video",
    profileId: "happywan-prime",
    video: sharedConstraints,
  },
] as const satisfies readonly HappywanCatalogModel[];

export function isHappywanProfile(value: unknown): value is HappywanProfileId {
  return typeof value === "string" && happywanProfileIds.includes(value as HappywanProfileId);
}

export function happywanCatalogModelByKey(key: string) {
  return happywanCatalogModels.find(model => model.key === key);
}

export function happywanCatalogModelByProfile(profileId: string) {
  return happywanCatalogModels.find(model => model.profileId === profileId);
}

export function happywanVideoConstraints(profileId: string): HappywanVideoConstraints | undefined {
  return happywanCatalogModelByProfile(profileId)?.video;
}
