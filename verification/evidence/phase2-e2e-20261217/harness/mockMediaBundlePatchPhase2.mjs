// Verification-only harness. Patches an isolated acceptance copy of the extracted desktop
// bundle so the existing isolatedMediaCatalog host resolves to a loopback mock media catalog.
// It never touches product source; it only injects test doubles into the acceptance copy.
import { readFile, writeFile } from "node:fs/promises";

const bundlePath = process.argv[2];
if (!bundlePath) throw new Error("用法：node mockMediaBundlePatchPhase2.mjs <bundle index.js>");
let text = await readFile(bundlePath, "utf8");
if (text.includes("__evMockMediaCatalog")) {
  console.log("bundle already patched");
  process.exit(0);
}

const marker = "模拟目录中的模型不可用或类型不匹配，未调用旧供应商。";
const markerIndex = text.indexOf(marker);
if (markerIndex < 0) throw new Error("未找到 isolatedMediaCatalog 语义标记，拒绝注入 Mock");
const before = text.slice(Math.max(0, markerIndex - 800), markerIndex);
const match = before.match(/if\(([A-Za-z0-9_$]+)\(\)\)([A-Za-z0-9_$]+)\("本机内测只允许执行已注册的静态媒体适配器"\);let ([A-Za-z0-9_$]+)=([A-Za-z0-9_$]+)\.getStore\(\);/);
if (!match) throw new Error("未匹配到本机静态适配器限制 / isolatedMediaCatalog 注入点");
const [, gateFn, throwFn, , store] = match;

const storeCall = `${store}.getStore()`;
const calls = text.split(storeCall).length - 1;
if (calls !== 2) throw new Error(`预期 2 处 ${storeCall}，实际 ${calls}`);
text = text.split(storeCall).join(`(${storeCall}??globalThis.__evMockMediaCatalog)`);
const gateOld = `if(${gateFn}())${throwFn}("本机内测只允许执行已注册的静态媒体适配器");`;
if (!text.includes(gateOld)) throw new Error("未找到静态适配器限制语句");
text = text.replace(gateOld, `if(${gateFn}()&&!globalThis.__evMockMediaCatalog)${throwFn}("本机内测只允许执行已注册的静态媒体适配器");`);

const mockCode = `
(function () {
  var builtin = process.getBuiltinModule;
  var fs = builtin("node:fs");
  var pathMod = builtin("node:path");
  var crypto = builtin("node:crypto");
  var root = pathMod.dirname(process.env.TOONFLOW_DATA_DIR || "");
  var dir = pathMod.join(root, "mock-media");
  function readJson(name, fallback) {
    try { return JSON.parse(fs.readFileSync(pathMod.join(dir, name), "utf8")); } catch { return fallback; }
  }
  function writeJson(name, value) {
    try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(pathMod.join(dir, name), JSON.stringify(value)); } catch {}
  }
  function append(entry) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.appendFileSync(pathMod.join(dir, "calls.ndjson"), JSON.stringify(Object.assign({ at: new Date().toISOString() }, entry)) + "\\n");
    } catch {}
  }
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function nextCall(mediaType) {
    var counters = readJson("counters.json", {});
    var value = (Number(counters[mediaType]) || 0) + 1;
    counters[mediaType] = value;
    writeJson("counters.json", counters);
    return value;
  }
  function fixture(mediaType, call) {
    var ext = mediaType === "image" ? "png" : "mp4";
    var nn = ("0" + call).slice(-2);
    var numbered = pathMod.join(dir, mediaType + "-" + nn + "." + ext);
    return fs.existsSync(numbered) ? numbered : pathMod.join(dir, mediaType + "." + ext);
  }
  function makeAdapter(mediaType) {
    return async function () {
      var config = readJson("config.json", {});
      var request = arguments.length && arguments[0] && typeof arguments[0] === "object" ? arguments[0] : {};
      var call = nextCall(mediaType);
      var source = fixture(mediaType, call);
      append({ event: "generate-start", mediaType: mediaType, call: call, fixture: pathMod.basename(source), prompt: request.prompt, providerId: request.providerId, modelId: request.modelId, hasFirstFrame: !!request.firstFrame });
      var delay = Number(config[mediaType + "DelayMs"] == null ? 300 : config[mediaType + "DelayMs"]);
      await sleep(isFinite(delay) ? Math.max(0, delay) : 300);
      var failKey = mediaType === "image" ? "failImageCall" : "failVideoCall";
      if (Number(config[failKey] || 0) === call) {
        var message = config.failMessage || ("Mock 媒体适配器故障注入：" + mediaType + " 第 " + call + " 次调用失败");
        append({ event: "generate-fail", mediaType: mediaType, call: call, message: message });
        var failure = new Error(message);
        failure.code = "MEDIA_TASK_FAILED";
        throw failure;
      }
      var bytes = fs.readFileSync(source);
      append({ event: "generate-done", mediaType: mediaType, call: call, fixture: pathMod.basename(source), bytes: bytes.length, sha256: crypto.createHash("sha256").update(bytes).digest("hex") });
      return [{ type: "base64", mediaType: mediaType, data: bytes.toString("base64"), mimeType: mediaType === "image" ? "image/png" : "video/mp4" }];
    };
  }
  globalThis.__evMockMediaCatalog = {
    models: [
      { providerId: "loopback", providerLabel: "Phase2 Acceptance Mock Media", modelId: "mock-image", label: "Mock Image", type: "image", supportsPrice: false },
      { providerId: "loopback", providerLabel: "Phase2 Acceptance Mock Media", modelId: "mock-video", label: "Mock Video", type: "video", supportsPrice: false }
    ],
    resolve: function (_request, type) {
      if (type === "image") return { generateImage: makeAdapter("image") };
      return { generateVideo: makeAdapter("video") };
    }
  };
})();
`;
text = `${mockCode}\n${text}`;
await writeFile(bundlePath, text, "utf8");
console.log(JSON.stringify({ patched: true, getStoreCallsReplaced: calls, bundleBytes: Buffer.byteLength(text) }));
