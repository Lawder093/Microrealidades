import { z } from "zod";
import { AccessError } from "@/lib/micro-id-server";
import {
  campaignDefinition,
  consentDefinition,
  instrumentDefinition,
  publicInstrument,
} from "@/lib/research/schema";
import { scoreResearch, validateResearchAnswers } from "@/lib/research/scoring";
import {
  researchBody,
  researchFailure,
  researchHeaders,
  requireResearchFlag,
  sameOrigin,
  researchRate,
  participantCapability,
  participantCookie,
  privateResearchState,
  publicResearchState,
  serviceResearch,
  tokenHash,
  recoveryForBegin,
  frozenLayout,
  scientificHash,
  type PrivateResearchSession,
} from "@/lib/research/server";

const input = z
  .object({
    action: z.enum([
      "landing",
      "open",
      "begin",
      "load",
      "recover",
      "start",
      "progress",
      "complete",
      "abandon",
      "resume",
      "withdraw",
      "export",
    ]),
    slug: z.string().regex(/^[a-z0-9-]{6,160}$/),
    invitationToken: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{40,90}$/)
      .optional(),
    privateToken: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{40,90}$/)
      .optional(),
    openingKey: z.string().uuid().optional(),
    beginKey: z.string().uuid().optional(),
    recoveryCode: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{40,90}$/)
      .optional(),
    adult: z.boolean().optional(),
    consent: z.boolean().optional(),
    consentVersionId: z.string().uuid().optional(),
    demographics: z.record(z.string(), z.string().max(160)).optional(),
    sessionId: z.string().uuid().optional(),
    revision: z.number().int().min(0).max(100000).optional(),
    saveKey: z.string().uuid().optional(),
    responses: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const parsed = input.safeParse(await researchBody(request));
    if (!parsed.success)
      throw new AccessError("Revisa los datos de la operación.", 400);
    const body = parsed.data;
    if (body.action !== "withdraw" && body.action !== "export")
      requireResearchFlag();
    await researchRate(request, body.action, body.slug);
    let capability = participantCapability(request, body.slug);
    if (
      ["recover", "withdraw", "export"].includes(body.action) &&
      body.recoveryCode
    )
      capability = body.recoveryCode;
    const common = {
      slug: body.slug,
      ...(body.privateToken
        ? { campaignAccessHash: tokenHash(body.privateToken) }
        : {}),
      ...(body.invitationToken
        ? { invitationHash: tokenHash(body.invitationToken) }
        : {}),
      ...(capability ? { recoveryHash: tokenHash(capability) } : {}),
    };
    if (body.action === "landing" || body.action === "open") {
      if (body.action === "open" && !body.openingKey)
        throw new AccessError("Falta la referencia de apertura.", 400);
      const result = await serviceResearch<{
        campaign: Record<string, unknown> & {
          configuration: unknown;
          consent_version_id: string;
        };
        consent: { id: string; definition: unknown };
        versions: Array<{ id: string; version: number; definition: unknown }>;
        hasRun: boolean;
      }>(body.action, {
        ...common,
        ...(body.openingKey ? { openingHash: tokenHash(body.openingKey) } : {}),
      });
      const config = campaignDefinition.parse(result.campaign.configuration);
      return Response.json(
        {
          campaign: {
            name: config.name,
            objective: config.objective,
            population: config.population,
            synthetic: config.synthetic,
            opensAt: config.opensAt,
            closesAt: config.closesAt,
            demographics: config.demographics,
          },
          consent: {
            id: result.consent.id,
            definition: consentDefinition.parse(result.consent.definition),
          },
          instruments: result.versions.map((v) => ({
            id: v.id,
            version: v.version,
            ...publicInstrument(instrumentDefinition.parse(v.definition)),
          })),
          hasRun: result.hasRun,
        },
        { headers: researchHeaders },
      );
    }
    if (body.action === "begin") {
      if (
        !body.beginKey ||
        body.adult !== true ||
        body.consent !== true ||
        !body.consentVersionId
      )
        throw new AccessError(
          "Confirma mayoría de edad y consentimiento antes de participar.",
          400,
        );
      const recovery = capability ?? recoveryForBegin(body.slug, body.beginKey),
        beginCommon = { ...common, recoveryHash: tokenHash(recovery) };
      const landing = await serviceResearch<{
          campaign: { configuration: unknown };
          versions: Array<{ id: string; definition: unknown }>;
        }>("landing", beginCommon),
        config = campaignDefinition.parse(landing.campaign.configuration),
        demographics = body.demographics ?? {};
      for (const [key, value] of Object.entries(demographics)) {
        const field = config.demographics.find((f) => f.key === key);
        if (!field || !field.options.includes(value))
          throw new AccessError(
            "La variable demográfica no está autorizada en esta campaña.",
            400,
          );
      }
      const result = await serviceResearch<{ runId: string; resumed: boolean }>(
        "begin",
        {
          ...common,
          recoveryHash: tokenHash(recovery),
          newRecoveryHash: tokenHash(recovery),
          adult: true,
          consent: true,
          consentVersionId: body.consentVersionId,
          demographics,
          layouts: Object.fromEntries(
            landing.versions.map((v) => [
              v.id,
              frozenLayout(instrumentDefinition.parse(v.definition)),
            ]),
          ),
        },
      );
      const state = await privateResearchState(body.slug, recovery);
      return Response.json(
        {
          state: publicResearchState(state),
          recoveryCode: capability ? undefined : recovery,
          resumed: result.resumed,
        },
        {
          headers: {
            ...researchHeaders,
            "Set-Cookie": participantCookie(body.slug, recovery),
          },
        },
      );
    }
    if (!capability)
      throw new AccessError(
        "Recupera tu acceso con el código privado de esta campaña.",
        401,
      );
    const state = await privateResearchState(body.slug, capability);
    if (body.action === "load" || body.action === "recover")
      return Response.json(
        { state: publicResearchState(state) },
        {
          headers: {
            ...researchHeaders,
            ...(body.action === "recover"
              ? { "Set-Cookie": participantCookie(body.slug, capability) }
              : {}),
          },
        },
      );
    if (body.action === "export")
      return Response.json(
        {
          participantId: state.participantId,
          campaign: state.campaign.name,
          sessions: state.sessions.map((s) => ({
            versionId: s.versionId,
            version: s.version,
            status: s.status,
            responses: s.responses,
          })),
        },
        {
          headers: {
            ...researchHeaders,
            "Content-Disposition":
              'attachment; filename="mis-respuestas-investigacion.json"',
          },
        },
      );
    if (["abandon", "resume", "withdraw"].includes(body.action)) {
      await serviceResearch(body.action, common);
      return Response.json({ ok: true }, { headers: researchHeaders });
    }
    const session = state.sessions.find((s) => s.id === body.sessionId) as
      | PrivateResearchSession
      | undefined;
    if (!session)
      throw new AccessError("Instrumento no disponible en tu aplicación.", 404);
    const definition = instrumentDefinition.parse(session.definition);
    if (body.action === "start") {
      await serviceResearch("start", { ...common, sessionId: session.id });
      return Response.json(
        {
          state: publicResearchState(
            await privateResearchState(body.slug, capability),
          ),
        },
        { headers: researchHeaders },
      );
    }
    if (body.action === "progress") {
      if (body.revision === undefined || !body.saveKey || !body.responses)
        throw new AccessError("Falta la referencia del avance.", 400);
      const responses = validateResearchAnswers(
          definition,
          body.responses,
          false,
        ),
        result = await serviceResearch("progress", {
          ...common,
          sessionId: session.id,
          revision: body.revision,
          saveKey: body.saveKey,
          responses,
          sourceHash: scientificHash(responses),
        });
      return Response.json(result, { headers: researchHeaders });
    }
    if (body.responses !== undefined)
      throw new AccessError(
        "La finalización utiliza el avance confirmado del servidor.",
        400,
      );
    if (session.status !== "completed") {
      if (body.revision === undefined)
        throw new AccessError("Falta la revisión confirmada.", 400);
      const result = scoreResearch(definition, session.responses);
      await serviceResearch("complete", {
        ...common,
        sessionId: session.id,
        revision: body.revision,
        result,
        algorithm: result.algorithm,
        sourceHash: scientificHash({
          versionHash: session.definitionHash,
          answers: session.responses,
          algorithm: result.algorithm,
        }),
      });
    }
    return Response.json(
      {
        state: publicResearchState(
          await privateResearchState(body.slug, capability),
        ),
      },
      { headers: researchHeaders },
    );
  } catch (error) {
    return researchFailure(error);
  }
}
