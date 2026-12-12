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
  const assertCurrentSession = () => {
    if (reqSessionGen !== clientSessionGeneration || init?.signal?.aborted) {
      throw new DOMException("Session changed", "AbortError");
    }
  };
  const res = await fetch(url, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  }).catch((error) => {
    // A late network failure must not roll back a mutation in a new ledger.
    assertCurrentSession();
    throw error;
  });

  const payload = await res.json().catch(() => null);

  assertCurrentSession();

  if (!res.ok) {
    const code = payload?.error?.code ?? "REQUEST_FAILED";
    const message = payload?.error?.message ?? "";
    if (
      res.status === 401 &&
      ["SESSION_REVOKED", "UNAUTHORIZED", "SESSION_EXPIRED"].includes(code) &&
      !url.startsWith("/api/v1/auth/") &&
      reqSessionGen === clientSessionGeneration &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(
        new CustomEvent("island:session-revoked", {
          detail: { code, message, sessionGen: reqSessionGen },
        })
      );
    }
    throw new ClientApiError(res.status, code, message);
  }

  return payload as T;
}
