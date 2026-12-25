import { randomBytes } from "node:crypto";

let dummyHash: Promise<string> | undefined;

export function hashPassword(password: string): Promise<string> {
  return Bun.password.hash(password, { algorithm: "argon2id" });
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  try {
    return await Bun.password.verify(password, passwordHash);
  } catch {
    return false;
  }
}

// 未知账号也执行一次 Argon2id 校验，避免通过响应耗时区分“账号不存在”和“密码错误”。
export async function verifyAgainstDummyPassword(password: string): Promise<void> {
  dummyHash ??= Bun.password.hash(randomBytes(16).toString("hex"), { algorithm: "argon2id" });
  await verifyPassword(password, await dummyHash);
}
