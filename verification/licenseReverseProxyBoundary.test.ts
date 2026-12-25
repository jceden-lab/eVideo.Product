import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";

/**
 * EVIDEO-V2-U5-2 WP3：D-16A 不修改 trust proxy，登录限流不信任 X-Forwarded-For。
 * 使用真实 Express 应用、回环随机端口与临时 SQLite；不启动真实反向代理或公网入口。
 */

const projectRoot = resolve(import.meta.dirname, "..");
const root = await mkdtemp(join(tmpdir(), "evideo-verify-u5-2-proxy-"));
const { loadConfig } = await import("../toonflow/apps/licenseServer/src/config.ts");
const { openLicenseDatabase } = await import("../toonflow/apps/licenseServer/src/db/client.ts");
const { createLicenseApp } = await import("../toonflow/apps/licenseServer/src/app.ts");

afterAll(async () => {
  const resolvedRoot = resolve(root);
  if (!resolvedRoot.startsWith(`${resolve(tmpdir())}${sep}`) || !resolvedRoot.includes("evideo-verify-")) {
    throw new Error("测试清理路径越界");
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    Bun.gc(true);
    await Bun.sleep(50);
    try {
      await rm(resolvedRoot, { recursive: true, force: true });
      return;
    } catch (error) {
      if (attempt === 4) throw error;
    }
  }
});

test("D-16A 默认 trust proxy 保持关闭，客户端 X-Forwarded-For 不能重置登录 IP 限流", async () => {
  const config = loadConfig({
    EV_LICENSE_ADMIN_TOKEN: randomBytes(32).toString("hex"),
    EV_LICENSE_LOGIN_RATE_LIMIT: "2",
    EV_LICENSE_LOGIN_RATE_WINDOW_SECONDS: "60",
  }, join(root, "data"));
  const database = openLicenseDatabase(config.dataDirectory);
  const app = createLicenseApp({ config, database });
  assert.equal(app.get("trust proxy"), false, "Express trust proxy 必须保持默认关闭");
  const server = app.listen(0, "127.0.0.1") as any;
  await new Promise<void>((resolvePromise, reject) => {
    server.once("listening", resolvePromise);
    server.once("error", reject);
  });
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  try {
    for (let index = 1; index <= 2; index++) {
      const response = await fetch(`${base}/api/license/auth/login`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": `203.0.113.${index}`,
        },
        body: "{}",
      });
      assert.equal(response.status, 400, "前两次由同一真实 TCP 来源进入，应通过限流后因请求体无效返回 400");
    }
    const limited = await fetch(`${base}/api/license/auth/login`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "203.0.113.3",
        "x-real-ip": "203.0.113.3",
      },
      body: "{}",
    });
    assert.equal(limited.status, 429);
    const body = await limited.json() as any;
    assert.equal(body.errorCode, "TOO_MANY_REQUESTS");
  } finally {
    server.closeAllConnections?.();
    await new Promise<void>(resolvePromise => server.close(() => resolvePromise()));
    database.client.close();
  }
});

test("D-16A 应用层登录限流默认值与实现均未关闭或扩大信任边界", async () => {
  const config = loadConfig({ EV_LICENSE_ADMIN_TOKEN: randomBytes(32).toString("hex") }, join(root, "defaults"));
  assert.equal(config.loginRateLimit, 120);
  assert.equal(config.loginRateWindowMs, 600_000);
  const appSource = await readFile(join(projectRoot, "toonflow", "apps", "licenseServer", "src", "app.ts"), "utf8");
  assert.equal(appSource.includes("trust proxy"), false);
  assert.equal(/x-forwarded-for|x-real-ip/iu.test(appSource), false);
  const routeSource = await readFile(join(projectRoot, "toonflow", "apps", "licenseServer", "src", "routes", "auth.ts"), "utf8");
  assert.match(routeSource, /limiter\.consume\(request\.ip \?\? request\.socket\.remoteAddress/u);
  assert.equal(/x-forwarded-for|x-real-ip/iu.test(routeSource), false);
});

test("D-16A/U5-L1 反向代理模板只暴露六个客户端路径方法，按真实 TCP 对端限流且不暴露管理接口", async () => {
  const template = await readFile(
    join(projectRoot, "toonflow", "apps", "licenseServer", "deploy", "nginxRateLimit.txt"),
    "utf8",
  );
  assert.match(template, /limit_req_zone \$binary_remote_addr zone=evideo_license_login:/u);
  assert.match(template, /limit_conn_zone \$binary_remote_addr zone=evideo_license_conn:/u);
  assert.match(template, /listen <OWNER_LAN_IP>:<HTTPS_PORT> ssl;/u);
  assert.match(template, /location = \/api\/license\/auth\/login \{/u);
  assert.match(template, /limit_req zone=evideo_license_login burst=5 nodelay;/u);
  assert.equal(template.includes("location /api/license/"), false);
  assert.equal(template.includes("/api/license/admin"), false);
  assert.equal(template.includes("location = /api/license/health"), false);
  const allowed = [
    ["/api/license/auth/login", "POST"],
    ["/api/license/auth/verify", "GET"],
    ["/api/license/auth/refresh", "POST"],
    ["/api/license/auth/logout", "POST"],
    ["/api/license/devices", "GET"],
    ["/api/license/devices/revoke", "POST"],
  ] as const;
  for (const [path, method] of allowed) {
    assert.match(template, new RegExp(`location = ${path.replaceAll("/", "\\/")} \\{[\\s\\S]*?limit_except ${method} \\{ deny all; \\}[\\s\\S]*?proxy_pass http:\\/\\/127\\.0\\.0\\.1:8092;`, "u"));
  }
  assert.equal((template.match(/location = \/api\/license\//gu) ?? []).length, allowed.length);
  assert.equal((template.match(/proxy_pass http:\/\/127\.0\.0\.1:8092;/gu) ?? []).length, allowed.length);
  assert.match(template, /location \/ \{\s*return 404;\s*\}/u);
  assert.equal(template.includes("$http_x_forwarded_for"), false);
  const directives = template.split(/\r?\n/u).filter(line => !line.trimStart().startsWith("#")).join("\n");
  assert.equal(directives.includes("real_ip_header"), false);
  assert.match(template, /proxy_set_header X-Forwarded-For "";/u);
  assert.match(template, /NOT validated against a live nginx instance/u);
});
