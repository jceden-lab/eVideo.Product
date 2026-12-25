import { freezeProductIdentity, productIdentityEquals, type ProductIdentity } from "@toonflow/assets/productProfile";

function failure(message: string): Error {
  return new Error(`产品身份校验失败：${message}，已停止加载业务界面。`);
}

export function parseServerIdentityResponse(body: unknown): ProductIdentity {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw failure("服务端身份响应结构无效");
  const envelope = body as { code?: unknown; data?: unknown; message?: unknown };
  if (envelope.code !== 200) {
    throw failure(typeof envelope.message === "string" && envelope.message ? envelope.message : "服务端未返回有效身份");
  }
  try {
    return freezeProductIdentity(envelope.data);
  } catch {
    throw failure("服务端返回的身份字段缺失或格式无效");
  }
}

export function verifyServerProductIdentity(expected: ProductIdentity, body: unknown): ProductIdentity {
  const actual = parseServerIdentityResponse(body);
  if (!productIdentityEquals(expected, actual)) throw failure("服务端运行时身份与当前界面构建不一致");
  return actual;
}

function expectedProductIdentityFromBuild(): unknown {
  return typeof __EVIDEO_EXPECTED_PRODUCT_IDENTITY__ === "undefined" ? null : __EVIDEO_EXPECTED_PRODUCT_IDENTITY__;
}

/** 当前构建的唯一产品显示名；V2 构建为 eVideo V2，开发或未注入身份时回退品牌名 eVideo。 */
export function productDisplayName(): string {
  const raw = expectedProductIdentityFromBuild();
  if (raw === null || raw === undefined) return "eVideo";
  try {
    return freezeProductIdentity(raw).productName;
  } catch {
    return "eVideo";
  }
}

// Web 启动业务 UI 前校验 Server 返回的运行时身份；缺失或不一致时抛出启动错误。
export async function assertServerProductIdentity(options: {
  expected?: unknown;
  fetcher?: typeof fetch;
} = {}): Promise<ProductIdentity> {
  const expectedRaw = options.expected === undefined ? expectedProductIdentityFromBuild() : options.expected;
  if (expectedRaw === null || expectedRaw === undefined) throw failure("编译期注入的期望身份缺失");
  let expected: ProductIdentity;
  try {
    expected = freezeProductIdentity(expectedRaw);
  } catch {
    throw failure("编译期注入的期望身份无效");
  }
  const doFetch = options.fetcher ?? fetch;
  let response: Response;
  try {
    response = await doFetch("/api/product/identity", {
      method: "GET",
      cache: "no-store",
      headers: { "x-toonflow-workspace": "1" },
    });
  } catch (error) {
    throw failure(`无法读取服务端身份（${error instanceof Error ? error.message : String(error)}）`);
  }
  if (!response.ok) throw failure(`无法读取服务端身份（HTTP ${response.status}）`);
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw failure("服务端身份响应不是有效 JSON");
  }
  return verifyServerProductIdentity(expected, body);
}
