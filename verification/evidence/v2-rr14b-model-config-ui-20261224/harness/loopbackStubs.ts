// RR14-B controlled loopback stubs for the model configuration page walkthrough.
// These are NOT real model services: they only answer GET /v1/models so the UI's real
// connection-test / discovery code path can be exercised deterministically offline.
//   :18451 chat stub  - 200 model list only for the expected synthetic key
//   :18452 chat stub  - always 401 (failure path)
//   :18453 happywan   - 200 model list
//   :18454 happywan   - 404 (gateway without /v1/models)
const expectedKey = "rr14b-loopback-synthetic-key";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function chatStub(port: number, mode: "ok" | "deny") {
  Bun.serve({
    hostname: "127.0.0.1",
    port,
    fetch(request) {
      const url = new URL(request.url);
      if (request.method !== "GET" || url.pathname !== "/v1/models") return json(404, { error: { message: "not found" } });
      const auth = request.headers.get("authorization") ?? "";
      if (mode === "deny" || auth !== `Bearer ${expectedKey}`) return json(401, { error: { message: "invalid api key" } });
      return json(200, {
        object: "list",
        data: [
          { id: "stub-alpha-chat", display_name: "Stub Alpha Chat" },
          { id: "stub-beta-vision", display_name: "Stub Beta Vision" },
        ],
      });
    },
  });
}

function happywanStub(port: number, mode: "ok" | "missing") {
  Bun.serve({
    hostname: "127.0.0.1",
    port,
    fetch(request) {
      const url = new URL(request.url);
      if (request.method !== "GET" || url.pathname !== "/v1/models") return json(404, { error: { message: "not found" } });
      const auth = request.headers.get("authorization") ?? "";
      if (auth !== `Bearer ${expectedKey}`) return json(401, { error: { message: "invalid api key" } });
      if (mode === "missing") return json(404, { error: { message: "model list endpoint is not provided by this gateway" } });
      return json(200, { object: "list", data: [{ id: "happywan" }, { id: "happywan-prime" }] });
    },
  });
}

chatStub(18451, "ok");
chatStub(18452, "deny");
happywanStub(18453, "ok");
happywanStub(18454, "missing");
console.log("rr14b loopback stubs listening on 18451/18452/18453/18454");
