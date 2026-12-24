import { z } from "zod";
import { AccessError } from "@/lib/micro-id-server";
import { supabaseRest } from "@/lib/supabase-rest";
import {
  aecEnabled,
  requireAec,
  aecRpc,
  aecHeaders,
  aecError,
  aecBody,
  identityUser,
  courseDefinition,
} from "@/lib/aec/server";
import { answer, communityId } from "@/lib/aec/schema";
import type { AecState, AecAdmin } from "@/lib/aec/types";
const uuid = z.string().uuid(),
  commands = z.discriminatedUnion("action", [
    z.object({ action: z.literal("enroll") }).strict(),
    z
      .object({
        action: z.literal("select"),
        enrollmentId: uuid,
        community: communityId,
      })
      .strict(),
    z
      .object({
        action: z.literal("attempt"),
        enrollmentId: uuid,
        itemId: z.string().max(80),
        requestKey: uuid,
        response: answer,
      })
      .strict(),
    z
      .object({
        action: z.literal("case.submit"),
        enrollmentId: uuid,
        community: communityId,
        expected: z.number().int().min(0),
        requestKey: uuid,
        reflection: z.string().trim().min(40).max(6000),
        criteria: z.record(z.string().max(80), z.boolean()),
      })
      .strict(),
    z
      .object({
        action: z.literal("case.review"),
        caseId: uuid,
        status: z.enum(["reviewed", "changes_requested"]),
        review: z.string().trim().min(10).max(6000),
      })
      .strict(),
    z
      .object({
        action: z.literal("assign"),
        enrollmentId: uuid,
        community: communityId,
      })
      .strict(),
    z
      .object({
        action: z.literal("staff.grant"),
        userId: uuid,
        role: z.enum(["coordinator", "reviewer"]),
        active: z.boolean(),
      })
      .strict(),
    z
      .object({
        action: z.literal("release.publish"),
        definition: courseDefinition,
        rightsConfirmed: z.literal(true),
      })
      .strict(),
    z.object({ action: z.literal("activate"), enabled: z.boolean() }).strict(),
  ]);
export async function GET(request: Request) {
  try {
    const view = new URL(request.url).searchParams.get("view") ?? "state";
    if (view === "status") {
      if (!aecEnabled())
        return Response.json(
          {
            enabled: false,
            sourceReady: false,
            reason: "experimental_disabled",
          },
          { headers: aecHeaders },
        );
      try {
        return Response.json(
          await supabaseRest("rpc/micro_aec_available", {
            method: "POST",
            body: "{}",
          }),
          { headers: aecHeaders },
        );
      } catch {
        return Response.json(
          { enabled: false, sourceReady: false, reason: "setup_pending" },
          { headers: aecHeaders },
        );
      }
    }
    const { token } = await identityUser(request);
    if (view === "export") {
      const s = await aecRpc<AecState>(token, "micro_aec_state");
      return Response.json(
        {
          kind: "registro_formativo_no_certificacion",
          course: s.course
            ? {
                title: s.course.title,
                version: s.course.version,
                sourceSha256: s.course.sourceSha256,
              }
            : null,
          enrollment: s.enrollment,
          mastered: s.mastered,
          cases: s.cases,
          history: s.history,
        },
        {
          headers: {
            ...aecHeaders,
            "Content-Disposition":
              'attachment; filename="aec-registro-formativo.json"',
          },
        },
      );
    }
    requireAec();
    if (view === "admin")
      return Response.json(
        await aecRpc<AecAdmin>(token, "micro_aec_admin_state"),
        { headers: aecHeaders },
      );
    if (view !== "state") throw new AccessError("Vista desconocida.", 404);
    return Response.json(await aecRpc<AecState>(token, "micro_aec_state"), {
      headers: aecHeaders,
    });
  } catch (error) {
    return aecError(error);
  }
}
export async function POST(request: Request) {
  try {
    requireAec();
    const { token } = await identityUser(request),
      parsed = commands.safeParse(await aecBody(request));
    if (!parsed.success)
      throw new AccessError(
        parsed.error.issues
          .slice(0, 5)
          .map((i) => i.message)
          .join(" "),
        400,
      );
    const { action, ...data } = parsed.data;
    return Response.json(
      await aecRpc(token, "micro_aec_command", {
        p_action: action,
        p_data: data,
      }),
      { headers: aecHeaders },
    );
  } catch (error) {
    return aecError(error);
  }
}
