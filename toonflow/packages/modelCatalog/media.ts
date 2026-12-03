import type { MediaModel } from "../toolScaffold/src/runtime";
import type { Catalog, MediaAdapter } from "./catalog";

// Only a host that supplies the matching static implementation can project an executable row.
const videoModes = ["text", "singleImage", "endFrameOptional", "startEndRequired", ["imageReference:4", "videoReference:2", "audioReference:2"]];
const motionRule = { type: "select", field: "motion", title: "模拟运动幅度", value: "normal", options: [{ label: "适中", value: "normal" }, { label: "轻微", value: "gentle" }] };
export const localMediaProfiles = {
  "loopback-image": { type: "image", mode: ["text", "singleImage", "multiReference"], imageSizes: ["1K", "2K"], imageRatios: ["1:1", "16:9", "9:16"], rules: [] },
  "loopback-video": { type: "video", mode: videoModes, durationResolutionMap: [{ duration: [4, 6], resolution: ["720p"] }, { duration: [4], resolution: ["1080p"] }], audio: "optional", rules: [motionRule] },
} satisfies Record<MediaAdapter, Pick<MediaModel, "type" | "mode" | "imageSizes" | "imageRatios" | "durationResolutionMap" | "audio" | "rules">>;

export function projectLocalMedia(catalog: Catalog, adapters: ReadonlySet<MediaAdapter>) {
  return catalog.providers.filter(provider => provider.enabled).flatMap(provider => provider.models.flatMap(model => {
    if (!model.enabled || !model.adapter || !adapters.has(model.adapter)) return [];
    const profile = localMediaProfiles[model.adapter];
    if (!model.capabilities.includes(profile.type)) return [];
    return [{ adapter: model.adapter, model: { ...profile, providerId: provider.id, providerLabel: provider.name, modelId: model.id, label: model.name || model.id } satisfies MediaModel }];
  }));
}
