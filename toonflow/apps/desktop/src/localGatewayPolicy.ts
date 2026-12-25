export type LocalAlphaRouteDisposition = "app" | "forbidden" | "pass";

type LocalAlphaRouteNetwork = "none" | "endpointHost" | "dedicatedPublicDownload";

export type LocalAlphaRouteGrant = {
  disposition: Exclude<LocalAlphaRouteDisposition, "forbidden">;
  authentication: "localGatewayOrigin" | "routeOwned";
  network: LocalAlphaRouteNetwork;
  hostPolicy: string;
};

const routeGrants = {
  "GET /api/ai/models": {
    disposition: "app",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Desktop V2 Catalog Host; no fallback or remote request",
  },
  "GET /api/ai/media/models": {
    disposition: "app",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Desktop V2 Catalog static media projection",
  },
  "POST /api/ai/media/generate": {
    disposition: "app",
    authentication: "routeOwned",
    network: "endpointHost",
    hostPolicy: "Kling endpointFetch; redirects and unconfirmed proxies fail closed",
  },
  "POST /api/ai/media/tasks/status": {
    disposition: "app",
    authentication: "routeOwned",
    network: "endpointHost",
    hostPolicy: "Kling endpointFetch; redirects and unconfirmed proxies fail closed",
  },
  "POST /api/ai/media/tasks/cancel": {
    disposition: "app",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local task AbortSignal only",
  },
  "POST /api/agent": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "endpointHost",
    hostPolicy: "V2 Chat Adapter through endpointFetch",
  },
  "POST /api/agent/answer": {
    disposition: "app",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local pending-question answer",
  },
  "POST /api/agent/branch": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local JSONL session",
  },
  "POST /api/agent/canvasResult": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local canvas call completion",
  },
  "POST /api/agent/create": {
    disposition: "app",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local JSONL session",
  },
  "GET /api/agent/get": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local JSONL session",
  },
  "GET /api/agent/list": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local JSONL session list",
  },
  "GET /api/agent/mentionSource": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local workspace files",
  },
  "DELETE /api/agent/message": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local JSONL session",
  },
  "DELETE /api/agent/queue": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local queue state",
  },
  "POST /api/agent/queue/steer": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local queue state",
  },
  "PATCH /api/agent/rename": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local JSONL session",
  },
  "GET /api/agent/skills": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Installed local skills only",
  },
  "POST /api/agent/stop": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local AbortSignal",
  },
  "POST /api/creative/plans/adopt": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local creative plan artifact adoption",
  },
  "POST /api/creative/plans/confirm": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local creative plan approval",
  },
  "POST /api/editing/plans/approve": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local editing plan approval with input snapshot",
  },
  "POST /api/editing/plans/create": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local editing plan creation",
  },
  "GET /api/editing/plans/get": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local editing plan read",
  },
  "GET /api/editing/plans/list": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local editing plan list",
  },
  "PUT /api/editing/plans/update": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local editing plan definition update",
  },
  "POST /api/editing/render/cancel": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local render job cancellation",
  },
  "POST /api/editing/render/retry": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Explicit local render job retry or finalize",
  },
  "POST /api/editing/render/start": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local approved editing plan render start",
  },
  "GET /api/editing/render/status": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local render job status",
  },
  "GET /api/creative/plans/get": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local creative plan record",
  },
  "GET /api/creative/plans/list": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local creative plan list",
  },
  "PUT /api/creative/plans/save": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local creative plan metadata edit",
  },
  "GET /api/connection/connection": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local connection status only",
  },
  "POST /api/connection/disconnect": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Return to local mode only",
  },
  "POST /api/desktop/clipboard/read": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local native clipboard",
  },
  "POST /api/desktop/clipboard/write": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local native clipboard",
  },
  "POST /api/desktop/notification": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local Windows notification",
  },
  "POST /api/desktop/openUrl": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Host opens validated HTTP/HTTPS URL only",
  },
  "POST /api/desktop/ready": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local lifecycle",
  },
  "POST /api/desktop/saveFile": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local native save dialog",
  },
  "POST /api/desktop/selectDirectory": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local native directory dialog",
  },
  "POST /api/desktop/selectSaveFile": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local native save dialog",
  },
  "GET /api/assets/list": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local asset root",
  },
  "POST /api/assets/mkdir": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local asset root",
  },
  "GET /api/assets/read": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local asset root",
  },
  "DELETE /api/assets/remove": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local asset root",
  },
  "POST /api/assets/rename": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local asset root",
  },
  "PUT /api/assets/save": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local asset root",
  },
  "POST /api/media/preview": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local temporary preview only",
  },
  "POST /api/ffmpeg/cancel": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local FFmpeg download cancellation",
  },
  "GET /api/ffmpeg/events": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local FFmpeg status event stream",
  },
  "POST /api/ffmpeg/execute": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local workspace FFmpeg execution",
  },
  "GET /api/ffmpeg/progress": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local FFmpeg download progress",
  },
  "GET /api/ffmpeg/status": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Installed FFmpeg status",
  },
  "GET /api/ext/list": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Installed local extensions only",
  },
  "GET /api/ext/read": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Installed local extensions only",
  },
  "PUT /api/ext/save": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Installed local extension config only",
  },
  "PUT /api/ext/setEnabled": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Installed local extensions only",
  },
  "GET /api/nodes/files": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Installed local nodes only",
  },
  "GET /api/nodes/get": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Installed local nodes only",
  },
  "PUT /api/nodes/save": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Installed local node config only",
  },
  "PUT /api/nodes/setEnabled": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Installed local nodes only",
  },
  "GET /api/project/get": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local project model read",
  },
  "GET /api/product/identity": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Read-only frozen product identity projection only",
  },
  "POST /api/project/initialize": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local project model initialization",
  },
  "POST /api/project/registerAsset": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local project asset registration",
  },
  "PUT /api/project/save": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local project model revisioned save",
  },
  "GET /api/settings/get": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local settings snapshot",
  },
  "PUT /api/settings/save": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local settings snapshot",
  },
  "GET /api/settings/personalization/get": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local personalization documents",
  },
  "PUT /api/settings/personalization/save": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local personalization documents",
  },
  "GET /api/settings/systemPrompt": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local prompt metadata",
  },
  "GET /api/multiTenant/user/session": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local session projection only; sharing and remote routes remain blocked",
  },
  "GET /api/tools/client": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Installed local tools only",
  },
  "GET /api/tools/get": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Installed local tools only",
  },
  "GET /api/tools/renderers": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Installed local tools only",
  },
  "PUT /api/tools/save": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Installed local tool config only",
  },
  "PUT /api/tools/setEnabled": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Installed local tools only",
  },
  "GET /api/workspaces/check": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local workspace boundary",
  },
  "POST /api/workspaces/clone": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "dedicatedPublicDownload",
    hostPolicy: "Public DNS validation, pinned HTTPS address, redirects revalidated",
  },
  "POST /api/workspaces/files/copy": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local workspace boundary",
  },
  "GET /api/workspaces/files/export": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local workspace boundary",
  },
  "POST /api/workspaces/files/importImage": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "dedicatedPublicDownload",
    hostPolicy: "Public DNS validation, pinned HTTP/HTTPS address, redirects revalidated",
  },
  "GET /api/workspaces/files/list": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local workspace boundary",
  },
  "POST /api/workspaces/files/mkdir": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local workspace boundary",
  },
  "GET /api/workspaces/files/read": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local workspace boundary",
  },
  "DELETE /api/workspaces/files/remove": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local workspace boundary",
  },
  "POST /api/workspaces/files/rename": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local workspace boundary",
  },
  "POST /api/workspaces/files/reveal": {
    disposition: "pass",
    authentication: "routeOwned",
    network: "none",
    hostPolicy: "Local workspace boundary and native reveal",
  },
  "PUT /api/workspaces/files/write": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local workspace boundary",
  },
  "GET /api/workspaces/list": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local directory picker boundary",
  },
  "POST /api/workspaces/selectDirectory": {
    disposition: "pass",
    authentication: "localGatewayOrigin",
    network: "none",
    hostPolicy: "Local native directory dialog",
  },
} as const satisfies Record<string, LocalAlphaRouteGrant>;

export const localAlphaRouteGrants: Readonly<Record<string, LocalAlphaRouteGrant>> = routeGrants;
const normalizedRouteGrants = new Map(
  Object.entries(routeGrants).map(([key, grant]) => [key.toLowerCase(), grant]),
);

const staticAppPaths = ["/", "/app.ico", "/favicon.ico", "/robots.txt", "/sw.js"];
const staticAppPrefixes = ["/assets/", "/@vite/", "/src/", "/node_modules/"];

function normalizeRoutePath(value: string) {
  let path = value.split(/[?#]/, 1)[0] ?? "";
  if (!path || path.length > 4096 || /[\u0000-\u001f\u007f]/.test(path)) return undefined;
  for (let attempt = 0; attempt < 3; attempt++) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(path);
    } catch {
      return undefined;
    }
    if (decoded === path) break;
    path = decoded;
  }
  if (/%[\da-f]{2}/i.test(path) || path.includes("\\") || path.includes(";")
    || path.includes("//") || /(?:^|\/)\.{1,2}(?:\/|$)/.test(path)) return undefined;
  path = path.toLowerCase();
  if (path.length > 1) path = path.replace(/\/+$/, "");
  return path;
}

export function localAlphaRouteDisposition(method: string, path: string): LocalAlphaRouteDisposition {
  const normalized = normalizeRoutePath(path);
  if (!normalized) return "forbidden";
  const normalizedMethod = method.toUpperCase();
  if (!normalized.startsWith("/api/")) {
    if ((normalizedMethod === "GET" || normalizedMethod === "HEAD")
      && (staticAppPaths.includes(normalized) || staticAppPrefixes.some(prefix => normalized.startsWith(prefix)))) return "pass";
    return "forbidden";
  }
  const grant = normalizedRouteGrants.get(`${normalizedMethod} ${normalized}`.toLowerCase());
  return grant?.disposition ?? "forbidden";
}
