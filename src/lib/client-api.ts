export class ClientApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ClientApiError";
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const payload = await res.json().catch(() => null);

  if (!res.ok) {
    const code = payload?.error?.code ?? "REQUEST_FAILED";
    const message = payload?.error?.message ?? "Không thể kết nối máy chủ.";
    if (res.status === 401 && code === "SESSION_REVOKED" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("island:session-revoked", { detail: { message } }));
    }
    throw new ClientApiError(res.status, code, message);
  }

  return payload as T;
}
