import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { requireTokenHash, mapRpcError } from "@/lib/auth";
import { jsonOk } from "@/lib/api-response";
import { normalizeSavingsGoalsSummary, saveGoal, savingsError } from "@/lib/savings-goals";

export async function GET(request: Request) {
  try {
    const token = requireTokenHash(request);
    const { data, error } = await getSupabaseAdmin().rpc("get_savings_goals_rpc", { p_token_hash: token });
    if (error || !data) mapRpcError(error, "GOALS_LOAD_FAILED", "Không thể tải heo đất.");
    const response = jsonOk(normalizeSavingsGoalsSummary(data));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (err) {
    return savingsError(err);
  }
}

export async function POST(request: Request) {
  return saveGoal(request);
}
