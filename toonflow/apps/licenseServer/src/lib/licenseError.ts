export class LicenseError extends Error {
  readonly errorCode: string;
  readonly status: number;
  readonly data: unknown;

  constructor(errorCode: string, message: string, status: number, data: unknown = null) {
    super(message);
    this.name = "LicenseError";
    this.errorCode = errorCode;
    this.status = status;
    this.data = data;
  }
}

export function isUniqueConstraintError(error: unknown): boolean {
  const failure = error as { code?: string; message?: string } | null;
  if (failure?.code?.startsWith("SQLITE_CONSTRAINT")) return true;
  return typeof failure?.message === "string" && failure.message.includes("UNIQUE constraint failed");
}
