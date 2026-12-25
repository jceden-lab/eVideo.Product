import type { CatalogSnapshotV2 } from "./catalogV2";

export type LocalModelCatalogHost = {
  read(): CatalogSnapshotV2;
  readSecret(connectionId: string): string | undefined;
};

const hostKey = Symbol.for("evideo.localModelCatalogHost");
const hostState = globalThis as typeof globalThis & { [hostKey]?: LocalModelCatalogHost };

export function setLocalModelCatalogHost(host?: LocalModelCatalogHost) {
  if (host) hostState[hostKey] = host;
  else delete hostState[hostKey];
}

export function getLocalModelCatalogHost() {
  return hostState[hostKey];
}
