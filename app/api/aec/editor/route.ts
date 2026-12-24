import { z } from "zod";
import { identityUser, AccessError } from "@/lib/micro-id-server";
import { aecRpc, aecBody, aecError } from "@/lib/aec/server";
import { courseDefinition } from "@/lib/aec/schema";
import { fileCourse, guestHeaders } from "@/lib/aec/guest-server";
import type { LearningRecord } from "@/lib/aec/learning";
export type EditorState = {
  role: "root" | "coordinator" | "reviewer";
  draft: null | {
    definition: z.infer<typeof courseDefinition>;
    revision: number;
    updated_at?: string;
  };
  published: null | {
    id: string;
    definition: z.infer<typeof courseDefinition>;
  };
  participants: Array<{ id: string; record: LearningRecord; version: string }>;
  fileDefinition?: z.infer<typeof courseDefinition>;
};
const data = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("save"),
      expected: z.number().int().min(0),
      definition: courseDefinition,
    })
    .strict(),
  z
    .object({
      action: z.literal("publish"),
      expected: z.number().int().min(0),
      definition: courseDefinition,
      rightsConfirmed: z.literal(true),
    })
    .strict(),
  z
    .object({
      action: z.literal("review"),
      participantId: z.string().uuid(),
      caseId: z.string().uuid(),
      expected: z.number().int().min(0),
      review: z.string().trim().min(10).max(6000),
    })
    .strict(),
]);
export async function GET(request: Request) {
  try {
    const { token } = await identityUser(request);
    const state = await aecRpc<EditorState>(token, "micro_aec_editor", {
      p_action: "load",
    });
    if (!state.draft && !state.published) {
      const source = await fileCourse();
      if (source) state.fileDefinition = source.definition;
    }
    return Response.json(state, { headers: guestHeaders });
  } catch (e) {
    return aecError(e);
  }
}
export async function POST(request: Request) {
  try {
    const { token } = await identityUser(request),
      body = data.safeParse(await aecBody(request));
    if (!body.success)
      throw new AccessError(
        body.error.issues
          .slice(0, 5)
          .map((i) => i.path.join(".") + ": " + i.message)
          .join(" "),
        400,
      );
    const { action, ...details } = body.data;
    return Response.json(
      await aecRpc<EditorState>(token, "micro_aec_editor", {
        p_action: action,
        p_data: details,
      }),
      { headers: guestHeaders },
    );
  } catch (e) {
    return aecError(e);
  }
}
