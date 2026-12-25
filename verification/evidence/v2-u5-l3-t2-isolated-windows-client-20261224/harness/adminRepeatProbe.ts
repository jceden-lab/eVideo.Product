// EVIDEO-V2-U5-L3-T2 isolated client: repeats an admin API request from the guest while the host
// samples the licence service TCP table (server-side peer observation for T2-09).
// Usage: bun adminRepeatProbe.ts <baseUrl> <count> <intervalMs>
const baseUrl = (process.argv[2] ?? "").replace(/\/+$/u, "");
const count = Number(process.argv[3] ?? "12");
const intervalMs = Number(process.argv[4] ?? "800");

const observations: Array<Record<string, unknown>> = [];
for (let index = 0; index < count; index++) {
  const started = performance.now();
  try {
    const response = await fetch(`${baseUrl}/api/license/admin/users/devices?userId=ev-t2-probe-nonexistent`, {
      method: "GET",
      headers: { accept: "application/json", "x-forwarded-for": "127.0.0.1", "x-real-ip": "127.0.0.1", forwarded: "for=127.0.0.1" },
    });
    const text = await response.text();
    let parsed: any = null;
    try { parsed = JSON.parse(text); } catch { parsed = null; }
    observations.push({
      index,
      at: new Date().toISOString(),
      status: response.status,
      code: parsed?.code ?? null,
      errorCode: parsed?.errorCode ?? null,
      elapsedMs: Math.round(performance.now() - started),
    });
  } catch (error: any) {
    observations.push({ index, at: new Date().toISOString(), status: null, networkError: `${error?.name ?? "Error"}:${String(error?.message ?? error).slice(0, 200)}` });
  }
  await Bun.sleep(intervalMs);
}

console.log(JSON.stringify({
  baseUrl,
  bunVersion: Bun.version,
  env: { NODE_USE_SYSTEM_CA: process.env.NODE_USE_SYSTEM_CA ?? null },
  note: "Spoofed forwarding headers are sent on purpose: the server-side admin guard must rely only on the TCP peer address.",
  count: observations.length,
  statusBuckets: observations.reduce<Record<string, number>>((acc, item) => {
    const key = String(item.status);
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {}),
  observations,
}));
