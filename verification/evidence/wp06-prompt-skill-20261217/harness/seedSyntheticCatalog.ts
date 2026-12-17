import { join } from "node:path";
import { openModelCatalog } from "../../../../toonflow/apps/desktop/src/modelCatalogStore.ts";
import { openModelCredentialProtection } from "../../../../toonflow/apps/desktop/src/modelCredential.ts";

function argument(name: string) {
  const index = process.argv.indexOf(name);
  const value = index >= 0 ? process.argv[index + 1] : undefined;
  if (!value) throw new Error(`缺少参数 ${name}`);
  return value;
}

const root = argument("--root");
const connectionId = argument("--connection-id");
const modelId = argument("--model-id");
const endpoint = argument("--endpoint");
const dataRoot = join(root, "data");
const catalogDirectory = join(dataRoot, "localModelCatalog");
const helperPath = join(root, "app", "eVideo", "Resources", "app", "modelCatalogAcl.exe");

const store = openModelCatalog(catalogDirectory, () => openModelCredentialProtection(), {
  buildScope: "production",
  security: {
    helperPath,
    scope: "custom",
    userDataRoot: dataRoot,
    localAppDataRoot: join(root, "localappdata"),
  },
});
try {
  let snapshot = store.read();
  snapshot = store.save({
    kind: "connection",
    revision: snapshot.revision,
    connectionId,
    connection: {
      name: "WP06 合成 Chat",
      protocolId: "openai-completions",
      endpoint,
      enabled: true,
      config: { timeout: 60, retries: 0, headers: [], organization: "" },
    },
    models: [{
      id: modelId,
      remoteModelId: modelId,
      displayName: "WP06 合成 Chat",
      enabled: true,
      capabilities: [{ id: "chat" }],
    }],
    credentialAction: "replace",
    secret: "wp06-synthetic-local-key",
  });
  snapshot = store.save({
    kind: "default",
    revision: snapshot.revision,
    capabilityId: "chat",
    model: { connectionId, modelId },
  });
  console.log(JSON.stringify({
    revision: snapshot.revision,
    buildScope: snapshot.buildScope,
    connection: snapshot.catalog.connections.map(item => ({ id: item.id, name: item.name, protocolId: item.protocolId, endpoint: item.endpoint })),
    models: snapshot.catalog.models.map(item => ({ id: item.id, connectionId: item.connectionId, displayName: item.displayName, capabilities: item.capabilities })),
    defaults: snapshot.catalog.defaults,
    credentialStatus: snapshot.credentialStatus,
  }, null, 2));
} finally {
  store.close();
}
