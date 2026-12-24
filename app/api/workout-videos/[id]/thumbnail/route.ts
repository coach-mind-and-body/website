import { handleWorkoutVideoThumbnailRequest } from "@/server/workoutVideoThumbnail";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleWorkoutVideoThumbnailRequest(req, Number(id));
}
