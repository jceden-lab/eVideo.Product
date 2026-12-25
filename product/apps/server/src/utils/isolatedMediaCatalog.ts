import { AsyncLocalStorage } from "node:async_hooks";
import type { MediaGenerationRequest, MediaModel } from "@toonflow/tools-scaffold/runtime";
import type { ProviderTaskData } from "@toonflow/providers";

export type IsolatedMediaAdapter = {
  generateImage?: (request: ImageRequest) => Promise<MediaAsset[]>;
  generateVideo?: (request: VideoRequest) => Promise<MediaAsset[]>;
  generateAudio?: undefined;
  resumeTask?: (checkpoint: ProviderTaskData) => Promise<MediaAsset[]>;
  getPrice?: undefined;
};
export type IsolatedMediaCatalog = {
  models: MediaModel[];
  resolve(request: MediaGenerationRequest, type: "image" | "video", context: {
    directory?: string; signal?: AbortSignal; save?: (data: ProviderTaskData) => Promise<void>; resume: boolean;
  }): IsolatedMediaAdapter | undefined;
};
// No environment switch, network registration or production caller. An isolated host must
// explicitly supply adapters in its own call scope; a saved config cannot install one.
export const isolatedMediaCatalog = new AsyncLocalStorage<IsolatedMediaCatalog>();
