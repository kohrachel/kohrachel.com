import { revalidateTag } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/server/bluebook/auth/gate";
import { itemTag } from "@/services/bluebook/items/cache-tags";
import { transcribeRecordingService } from "@/services/bluebook/recordings/transcribe";

// A long recording takes a while to transcribe.
export const maxDuration = 300;

const paramsSchema = z.object({ id: z.coerce.number().int().positive() });

// A route, not a server action: actions run one at a time per browser, so a
// slow one would hold up playing or saving.
export async function POST(
  _req: Request,
  ctx: RouteContext<"/bluebook/recordings/[id]/transcribe">,
) {
  const actor = await requireMember().catch(() => null);
  if (!actor) return new Response(null, { status: 401 });
  const params = paramsSchema.safeParse(await ctx.params);
  if (!params.success) return new Response(null, { status: 404 });

  const startedAt = Date.now();
  try {
    const result = await transcribeRecordingService(actor, params.data.id);
    if (!result.ok) return new Response(null, { status: 404 });
    revalidateTag(itemTag(result.itemId), { expire: 0 });
    console.info(
      `transcribed recording ${params.data.id} in ${Date.now() - startedAt} ms`,
    );
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error(
      `transcribing recording ${params.data.id} failed after ${Date.now() - startedAt} ms`,
      error,
    );
    return new Response(null, { status: 502 });
  }
}
