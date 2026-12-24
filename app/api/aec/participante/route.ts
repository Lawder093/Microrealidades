import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AccessError } from "@/lib/micro-id-server";
import { aecBody } from "@/lib/aec/server";
import { publicCourse } from "@/lib/aec/schema";
import { answer } from "@/lib/aec/schema";
import {
  learnerName,
  learningCommand,
  newLearningRecord,
  applyLearning,
  gradeActivity,
} from "@/lib/aec/learning";
import {
  currentCourse,
  courseForRelease,
  guestRpc,
  guestHeaders,
  learningToken,
  learningCookie,
  randomLearningToken,
  sessionHash,
  sameLearningOrigin,
  publicSource,
  learningRate,
  type PrivateGuest,
} from "@/lib/aec/guest-server";
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), name: learnerName }).strict(),
  z.object({ action: z.literal("reset") }).strict(),
  z
    .object({
      action: z.literal("grade"),
      releaseId: z.string().max(180),
      itemId: z.string().max(80),
      response: answer,
    })
    .strict(),
  z
    .object({
      action: z.literal("command"),
      expected: z.number().int().min(0),
      command: learningCommand,
    })
    .strict(),
]);
function failure(e: unknown) {
  return Response.json(
    {
      error:
        e instanceof Error ? e.message : "No se pudo completar la operación.",
    },
    {
      status: e instanceof AccessError ? e.status : 400,
      headers: guestHeaders,
    },
  );
}
function snapshot(loaded: PrivateGuest) {
  return {
    ...publicSource({
      definition: loaded.definition,
      releaseId: loaded.releaseId,
      remote: true,
    }),
    record: loaded.record,
  };
}
export async function GET(request: Request) {
  try {
    const token = learningToken(request);
    if (token && process.env.AEC_FORCE_LOCAL !== "true") {
      try {
        const loaded = await guestRpc<PrivateGuest | null>(
          "micro_aec_guest_load",
          { p_hash: sessionHash(token) },
        );
        if (loaded)
          return Response.json(snapshot(loaded), { headers: guestHeaders });
      } catch {}
    }
    const source = await currentCourse();
    if (!source)
      return Response.json(
        {
          course: null,
          record: null,
          error:
            "No se encontró el archivo de contenidos del curso. El administrador puede incorporarlo desde Curso AEC en MicroAdmin.",
        },
        { status: 503, headers: guestHeaders },
      );
    return Response.json(
      { ...publicSource(source), record: null },
      {
        headers: {
          ...guestHeaders,
          "Set-Cookie": learningCookie(request, token ?? randomLearningToken()),
        },
      },
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    sameLearningOrigin(request);
    const parsed = input.safeParse(await aecBody(request));
    if (!parsed.success)
      throw new AccessError(
        parsed.error.issues
          .slice(0, 3)
          .map((v) => v.message)
          .join(" "),
        400,
      );
    const data = parsed.data,
      token = learningToken(request);
    if (data.action === "reset")
      return Response.json(
        { ok: true },
        {
          headers: {
            ...guestHeaders,
            "Set-Cookie": learningCookie(request, "", true),
          },
        },
      );
    if (data.action === "grade") {
      const source = await courseForRelease(data.releaseId);
      return Response.json(
        { grade: gradeActivity(source.definition, data.itemId, data.response) },
        { headers: guestHeaders },
      );
    }
    if (data.action === "start") {
      const source = await currentCourse();
      if (!source)
        throw new AccessError(
          "Falta incorporar el contenido original del curso.",
          503,
        );
      if (!source.remote)
        throw new AccessError(
          "El avance se registra en este navegador; no requiere un registro remoto.",
          409,
        );
      await learningRate(request, "start");
      const capability = token ?? randomLearningToken();
      const record = newLearningRecord(
        source.definition,
        source.releaseId,
        randomUUID(),
        data.name,
        new Date().toISOString(),
      );
      const loaded = await guestRpc<PrivateGuest>("micro_aec_guest_create", {
        p_hash: sessionHash(capability),
        p_release: source.releaseId,
        p_state: record,
      });
      return Response.json(snapshot(loaded), {
        headers: {
          ...guestHeaders,
          "Set-Cookie": learningCookie(request, capability),
        },
      });
    }
    if (!token)
      throw new AccessError(
        "Esta sesión de aprendizaje ya no está disponible en el navegador.",
        401,
      );
    await learningRate(request, "command");
    const loaded = await guestRpc<PrivateGuest | null>("micro_aec_guest_load", {
      p_hash: sessionHash(token),
      p_request: data.command.requestKey,
    });
    if (!loaded)
      throw new AccessError("No se encontró tu sesión de aprendizaje.", 401);
    const command = data.command,
      grade =
        command.action === "attempt"
          ? gradeActivity(loaded.definition, command.itemId, command.response)
          : undefined;
    if (loaded.priorCommand) {
      if (
        JSON.stringify(loaded.priorCommand) !==
        JSON.stringify(JSON.parse(JSON.stringify(command)))
      ) {
        // PostgreSQL jsonb cambia el orden de propiedades: comparar valores, no el orden textual.
        const canonical = (v: unknown): string =>
          v && typeof v === "object"
            ? Array.isArray(v)
              ? "[" + v.map(canonical).join(",") + "]"
              : "{" +
                Object.entries(v)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([k, x]) => JSON.stringify(k) + ":" + canonical(x))
                  .join(",") +
                "}"
            : JSON.stringify(v);
        if (canonical(loaded.priorCommand) !== canonical(command))
          throw new AccessError(
            "No se puede reutilizar la referencia de un envío diferente.",
            409,
          );
      }
      return Response.json(
        { ...snapshot(loaded), grade },
        { headers: guestHeaders },
      );
    }
    if (loaded.record.revision !== data.expected)
      throw new AccessError(
        "El avance cambió en otra pestaña. Actualiza el registro antes de reintentar.",
        409,
      );
    const next = applyLearning(
      loaded.definition,
      loaded.record,
      command,
      new Date().toISOString(),
      grade,
    );
    const record = await guestRpc<PrivateGuest["record"]>(
      "micro_aec_guest_commit",
      {
        p_hash: sessionHash(token),
        p_expected: loaded.record.revision,
        p_request: command.requestKey,
        p_command: command,
        p_state: next,
      },
    );
    return Response.json(
      {
        ...snapshot({ ...loaded, record }),
        course: publicCourse(loaded.definition),
        grade,
      },
      { headers: guestHeaders },
    );
  } catch (e) {
    return failure(e);
  }
}
