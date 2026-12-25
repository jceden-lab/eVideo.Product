export interface ApiResponse<T = unknown> {
  code: number;
  errorCode?: string;
  data: T | null;
  message: string;
}

export function success<T = unknown>(data: T | null = null, message = "成功"): ApiResponse<T> {
  return { code: 200, data, message };
}

export function failure(errorCode: string, message: string, status: number, data: unknown = null): ApiResponse {
  return { code: status, errorCode, data, message };
}
