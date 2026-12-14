import { transferSavings, type GoalContext } from "@/lib/savings-goals";

export async function POST(request: Request, context: GoalContext) {
  return transferSavings(request, context, "expense");
}
