import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

export async function GET(request: Request) {
  try {
    const session = await requireActiveSession(request);
    return jsonOk({
      ledger: {
        id: session.ledgerId,
        displayName: session.displayName,
        email: session.email,
        timezone: session.timezone,
      },
      device: {
        id: session.sessionId,
        deviceName: session.deviceName,
        createdAt: session.createdAt,
        lastSeenAt: session.lastSeenAt,
        expiresAt: session.expiresAt,
      },
    });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) {
      clearSessionCookie(res);
    }
    return res;
  }
}
