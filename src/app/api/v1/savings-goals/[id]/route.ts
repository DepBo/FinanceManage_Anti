import { saveGoal, type GoalContext } from "@/lib/savings-goals";

export async function PATCH(request: Request, context: GoalContext) {
  return saveGoal(request, context);
}

export async function DELETE(request: Request, context: GoalContext) {
  return saveGoal(request, context, true);
}
