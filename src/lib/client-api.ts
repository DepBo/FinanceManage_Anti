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

let clientSessionGeneration = 0;

export function bumpClientSessionGeneration(): number {
  clientSessionGeneration += 1;
  return clientSessionGeneration;
}

export function getClientSessionGeneration(): number {
  return clientSessionGeneration;
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const reqSessionGen = clientSessionGeneration;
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
    const message = payload?.error?.message ?? "";
    if (
      res.status === 401 &&
      code === "SESSION_REVOKED" &&
      reqSessionGen === clientSessionGeneration &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(
        new CustomEvent("island:session-revoked", {
          detail: { message, sessionGen: reqSessionGen },
        })
      );
    }
    throw new ClientApiError(res.status, code, message);
  }

  return payload as T;
}
