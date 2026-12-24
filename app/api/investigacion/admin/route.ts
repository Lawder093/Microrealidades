import { supabaseRest, SupabaseRestError } from "@/lib/supabase-rest";
import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { AccessError, identityRest, identityUser } from "@/lib/micro-id-server";
import {
  instrumentDefinition,
  researchItem,
  consentDefinition,
  campaignDefinition,
  stageLabels,
  expertCriteria,
  publicInstrument,
  type InstrumentDefinition,
} from "@/lib/research/schema";
import {
  analyzeResearch,
  ANALYSIS_ALGORITHM,
  summarizeExpertReviews,
  type ResearchObservation,
} from "@/lib/research/statistics";
import {
  researchDictionary,
  researchDataCsv,
  researchReport,
} from "@/lib/research/exports";
import {
  researchOrigin,
  researchRate,
  researchRpc as identityRpc,
  researchIdentity,
  researchFailure,
  researchBody,
  researchHeaders,
  requireResearchFlag,
  privateVersion,
  scientificHash,
  invitationToken,
  privateCampaignToken,
  tokenHash,
} from "@/lib/research/server";

export const runtime = "nodejs";
export const maxDuration = 60;
const uuid = z.string().uuid(),
  reason = z.string().trim().min(10).max(3000),
  windowFilter = {
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
  };
const command = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("instrument.create"),
      definition: instrumentDefinition,
    })
    .strict(),
  z
    .object({
      action: z.literal("instrument.save"),
      id: uuid,
      expected: z.number().int().positive(),
      definition: instrumentDefinition,
    })
    .strict(),
  z
    .object({
      action: z.literal("instrument.freeze"),
      id: uuid,
      expected: z.number().int().positive(),
      reason,
    })
    .strict(),
  z
    .object({
      action: z.literal("instrument.stage"),
      id: uuid,
      expected: z.number().int().positive(),
      stage: z.enum(
        Object.keys(stageLabels).filter((s) => s !== "published") as [
          string,
          ...string[],
        ],
      ),
      reason,
    })
    .strict(),
  z
    .object({
      action: z.literal("instrument.publish"),
      id: uuid,
      versionId: uuid,
      expected: z.number().int().positive(),
      reason: reason.min(40),
    })
    .strict(),
  z
    .object({
      action: z.literal("instrument.import"),
      sourceId: z.string().regex(/^[a-z0-9_]{1,120}$/),
    })
    .strict(),
  z
    .object({
      action: z.literal("bank.save"),
      id: uuid.nullable(),
      expected: z.number().int().min(0),
      definition: researchItem,
      reason: reason.min(10),
      shared: z.boolean(),
    })
    .strict(),
  z
    .object({
      action: z.literal("consent.create"),
      definition: consentDefinition,
      previousId: uuid.nullable().optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal("campaign.create"),
      configuration: campaignDefinition,
    })
    .strict(),
  z
    .object({
      action: z.literal("campaign.state"),
      campaignId: uuid,
      state: z.enum(["active", "paused", "closed", "archived"]),
    })
    .strict(),
  z
    .object({
      action: z.literal("invitation.create"),
      campaignId: uuid,
      label: z.string().trim().max(160),
    })
    .strict(),
  z
    .object({
      action: z.literal("invitation.revoke"),
      campaignId: uuid,
      invitationId: uuid,
    })
    .strict(),
  z
    .object({
      action: z.literal("collaborator.set"),
      instrumentId: uuid,
      userId: uuid,
      active: z.boolean(),
    })
    .strict(),
  z
    .object({
      action: z.literal("access.grant"),
      userId: uuid,
      role: z.enum(["investigator", "reviewer"]),
      active: z.boolean(),
    })
    .strict(),
  z
    .object({
      action: z.literal("evidence.add"),
      instrumentId: uuid,
      versionId: uuid.nullable(),
      kind: z.enum([
        "theory",
        "method",
        "expert",
        "pilot",
        "validity",
        "limitation",
        "change",
        "ethics",
      ]),
      title: z.string().trim().min(3).max(250),
      body: z.string().trim().min(10).max(20000),
      reference: z.string().max(1500),
    })
    .strict(),
  z
    .object({
      action: z.literal("review.invite"),
      instrumentId: uuid,
      versionId: uuid,
      userId: uuid,
    })
    .strict(),
  z
    .object({
      action: z.literal("review.accept"),
      token: z.string().regex(/^[a-zA-Z0-9_-]{40,90}$/),
    })
    .strict(),
  z
    .object({
      action: z.literal("review.save"),
      versionId: uuid,
      ratings: z.record(
        z.string(),
        z.record(z.string(), z.number().int().min(1).max(5)),
      ),
      comments: z.record(z.string(), z.string().max(3000)).default({}),
      final: z.boolean().default(true),
      notes: z.string().max(15000),
    })
    .strict(),
  z
    .object({
      action: z.literal("analyze"),
      campaignId: uuid,
      versionId: uuid,
      ...windowFilter,
    })
    .strict(),
  z
    .object({
      action: z.literal("exclusion.save"),
      sessionId: uuid,
      excluded: z.boolean(),
      reason,
    })
    .strict(),
  z
    .object({
      action: z.literal("publication.link"),
      campaignId: uuid,
      postId: uuid,
    })
    .strict(),
  z
    .object({
      action: z.literal("privacy.resolve"),
      id: uuid,
      resolution: z.string().trim().min(30).max(5000),
    })
    .strict(),
  z
    .object({
      action: z.literal("export.qualitative"),
      campaignId: uuid,
      versionId: uuid,
      approved: z.literal(true),
      authorization: z.string().trim().min(30).max(1000),
      ...windowFilter,
      page: z.number().int().min(0).max(10000),
      pageSize: z.number().int().min(1).max(500).default(100),
    })
    .strict(),
]);
type Dataset = { total: number; rows: ResearchObservation[] };
async function dataset(
  token: string,
  campaignId: string,
  versionId: string,
  limit = 2001,
  offset = 0,
  qualitative = false,
  period: { from?: string; to?: string } = {},
) {
  return identityRpc<Dataset>(token, "micro_research_dataset", {
    p_campaign: campaignId,
    p_version: versionId,
    p_limit: limit,
    p_offset: offset,
    p_qualitative: qualitative,
    p_from: period.from ?? null,
    p_to: period.to ?? null,
  });
}
function download(
  body: string,
  name: string,
  type = "text/csv; charset=utf-8",
) {
  if (Buffer.byteLength(body, "utf8") > 3000000)
    throw new AccessError(
      "El archivo supera 3 MB. Reduce el tamaño del lote de exportación; no se truncaron datos.",
      413,
    );
  return new Response(body, {
    headers: {
      ...researchHeaders,
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${name}"`,
    },
  });
}
async function checkedInvitation(token: string, id: string) {
  const rows = await identityRest<
    Array<{
      id: string;
      campaign_id: string;
      token_hash: string;
      claimed_at: string | null;
      revoked_at: string | null;
    }>
  >(
    token,
    `micro_research_invitations?id=eq.${id}&select=id,campaign_id,token_hash,claimed_at,revoked_at&limit=1`,
  );
  const row = rows[0];
  if (!row || row.claimed_at || row.revoked_at)
    throw new AccessError(
      "Solo puedes copiar invitaciones vigentes que todavía no se han utilizado.",
      409,
    );
  const value = invitationToken(row.id, row.campaign_id);
  if (tokenHash(value) !== row.token_hash)
    throw new AccessError(
      "El secreto de invitaciones cambió. Retira esta invitación sin uso y genera una nueva.",
      409,
    );
  const campaigns = await identityRest<Array<{ slug: string }>>(
    token,
    `micro_research_campaigns?id=eq.${row.campaign_id}&select=slug&limit=1`,
  );
  if (!campaigns[0]) throw new AccessError("Campaña no autorizada.");
  return {
    path: `/investigacion/participar/${campaigns[0].slug}/invitacion/${value}`,
    campaignId: row.campaign_id,
  };
}
export async function GET(request: Request) {
  try {
    const { token, role, user } = await researchIdentity(request),
      query = new URL(request.url).searchParams,
      view = query.get("view") ?? "snapshot";
    await researchRate(request, "admin-read", user.id);
    if (view === "snapshot") {
      const id = query.get("instrumentId");
      if (id && !uuid.safeParse(id).success)
        throw new AccessError("Instrumento inválido.", 400);
      const result = await identityRpc<Record<string, unknown>>(
        token,
        "micro_research_snapshot",
        { p_instrument: id ?? null },
      );
      if (result.versions) {
        for (const version of result.versions as Array<{
          definition: InstrumentDefinition;
          presentation?: unknown;
        }>)
          version.presentation = publicInstrument(version.definition);
      }
      result.reviewSummary = [];
      result.reviewSummaries = Object.fromEntries(
        (
          (result.versions ?? []) as Array<{
            id: string;
            definition: InstrumentDefinition;
          }>
        ).map((v) => [
          v.id,
          summarizeExpertReviews(
            (
              (result.reviews ?? []) as Array<
                Parameters<typeof summarizeExpertReviews>[0][number] & {
                  version_id: string;
                }
              >
            ).filter((r) => r.version_id === v.id),
            v.definition.items.map((i) => i.id),
          ),
        ]),
      );
      return Response.json(result, { headers: researchHeaders });
    }
    if (view === "metrics") {
      const filter = z
        .object({
          ...windowFilter,
          instrumentId: uuid.optional(),
          campaignId: uuid.optional(),
          versionId: uuid.optional(),
          area: z.string().max(160).optional(),
          stage: z.string().max(40).optional(),
        })
        .strict()
        .safeParse(
          Object.fromEntries(
            [...query.entries()].filter(([k]) => k !== "view"),
          ),
        );
      if (!filter.success) throw new AccessError("Filtros inválidos.", 400);
      const metrics = await identityRpc<Record<string, unknown>>(
        token,
        "micro_research_metrics",
        { p_filter: filter.data },
      );
      return Response.json(
        { ...metrics, userId: user.id, generatedAt: new Date().toISOString() },
        { headers: researchHeaders },
      );
    }
    if (view === "bankHistory") {
      const id = uuid.parse(query.get("itemId")),
        history = await identityRest(
          token,
          `micro_research_item_versions?item_id=eq.${id}&select=id,version,definition,reason,created_at&order=version.desc&limit=200`,
        ),
        usage = await identityRpc(token, "micro_research_bank_usage", {
          p_item: id,
        });
      return Response.json({ history, usage }, { headers: researchHeaders });
    }
    if (view === "sources") {
      if (role === "reviewer")
        throw new AccessError("La revisión no incluye el banco operativo.");
      const { talentResearchSources } = await import("@/lib/research/adapters");
      return Response.json(
        { sources: talentResearchSources() },
        { headers: researchHeaders },
      );
    }
    if (view === "invitation" || view === "qr") {
      const id = query.get("invitationId");
      let path: string;
      if (id) {
        if (!uuid.safeParse(id).success)
          throw new AccessError("Invitación inválida.", 400);
        path = (await checkedInvitation(token, id)).path;
      } else {
        const campaignId = uuid.parse(query.get("campaignId")),
          rows = await identityRest<
            Array<{
              id: string;
              slug: string;
              access_hash: string | null;
              configuration: { modality: string };
            }>
          >(
            token,
            `micro_research_campaigns?id=eq.${campaignId}&select=id,slug,access_hash,configuration&limit=1`,
          );
        if (!rows[0] || rows[0].configuration.modality === "invitation")
          throw new AccessError(
            "Esta campaña requiere una invitación individual.",
          );
        path = "/investigacion/participar/" + rows[0].slug;
        if (rows[0].configuration.modality === "private") {
          const value = privateCampaignToken(rows[0].id);
          if (tokenHash(value) !== rows[0].access_hash)
            throw new AccessError(
              "El secreto privado no corresponde a esta campaña.",
              409,
            );
          path += "/privado/" + value;
        }
      }
      const link = new URL(path, researchOrigin(request)).toString();
      if (view === "invitation")
        return Response.json({ link }, { headers: researchHeaders });
      const qr = await import("qrcode");
      return download(
        await qr.toString(link, {
          type: "svg",
          width: 600,
          margin: 4,
          errorCorrectionLevel: "M",
        }),
        "invitacion-microrealidades.svg",
        "image/svg+xml",
      );
    }
    if (view === "analysis") {
      const id = uuid.parse(query.get("id")),
        rows = await identityRest<Array<Record<string, unknown>>>(
          token,
          `micro_research_analyses?id=eq.${id}&select=*&limit=1`,
        );
      if (!rows[0]) throw new AccessError("Análisis no autorizado.", 404);
      return Response.json(rows[0], { headers: researchHeaders });
    }
    if (view === "export") {
      const period = z.object(windowFilter).parse({
          ...(query.get("from") ? { from: query.get("from") } : {}),
          ...(query.get("to") ? { to: query.get("to") } : {}),
        }),
        campaignId = uuid.parse(query.get("campaignId")),
        versionId = uuid.parse(query.get("versionId")),
        page = z.coerce
          .number()
          .int()
          .min(0)
          .max(10000)
          .parse(query.get("page") ?? 0),
        pageSize = z.coerce
          .number()
          .int()
          .min(1)
          .max(500)
          .parse(query.get("pageSize") ?? 100),
        version = await privateVersion(token, versionId),
        format = z
          .enum(["raw", "recoded", "json", "dictionary", "report", "versions"])
          .parse(query.get("format"));
      const data = await dataset(
          token,
          campaignId,
          versionId,
          pageSize,
          page * pageSize,
          false,
          period,
        ),
        metadata = {
          campaignId,
          versionId,
          version: version.version,
          definitionHash: version.definition_hash,
          total: data.total,
          page,
          pageSize,
          hasMore: (page + 1) * pageSize < data.total,
          qualitativeIncluded: false,
          period: { from: period.from ?? null, to: period.to ?? null },
          csvSafety:
            "Las cadenas que parecen fórmulas reciben un apóstrofo inicial en CSV; JSON conserva las cadenas originales.",
        };
      await identityRpc(token, "micro_research_export_audit", {
        p_campaign: campaignId,
        p_version: versionId,
        p_format: format,
        p_rows: data.rows.length,
      });
      if (format === "json")
        return download(
          JSON.stringify(
            { metadata, definition: version.definition, rows: data.rows },
            null,
            2,
          ),
          "investigacion-original.json",
          "application/json",
        );
      if (format === "dictionary")
        return download(
          JSON.stringify(
            { metadata, variables: researchDictionary(version.definition) },
            null,
            2,
          ),
          "diccionario-variables.json",
          "application/json",
        );
      if (format === "versions") {
        const rows = await identityRest(
          token,
          `micro_research_versions?instrument_id=eq.${version.instrument_id}&select=id,version,definition_hash,reason,created_at&order=version.asc`,
        );
        return download(
          JSON.stringify({ metadata, versions: rows }, null, 2),
          "historial-versiones.json",
          "application/json",
        );
      }
      if (format === "report") {
        const all = await dataset(
          token,
          campaignId,
          versionId,
          2001,
          0,
          false,
          period,
        );
        if (all.total > 2000)
          throw new AccessError(
            "Reduce el periodo o exporta la base por lotes; no se genera un informe parcial silenciosamente.",
            400,
          );
        const result = analyzeResearch(version.definition, all.rows, {
          campaignId,
          versionId,
          definitionHash: version.definition_hash,
        });
        return download(
          researchReport(version.definition, result, period),
          "informe-pilotaje.md",
          "text/markdown; charset=utf-8",
        );
      }
      return download(
        researchDataCsv(
          version.definition,
          data.rows,
          format === "recoded",
          false,
          { campaignId, versionId, definitionHash: version.definition_hash },
        ),
        `investigacion-${format}-pagina-${page + 1}.csv`,
      );
    }
    throw new AccessError("Vista de investigación no encontrada.", 404);
  } catch (error) {
    return researchFailure(error);
  }
}

export async function POST(request: Request) {
  try {
    requireResearchFlag();
    const parsed = command.safeParse(await researchBody(request));
    if (!parsed.success)
      throw new AccessError(
        parsed.error.issues
          .slice(0, 6)
          .map((e) => e.message)
          .join(" "),
        400,
      );
    const body = parsed.data;
    const identity =
        body.action === "review.accept"
          ? await identityUser(request)
          : await researchIdentity(request),
      token = identity.token;
    await researchRate(request, "admin-write", identity.user.id);
    const execute = (action: string, data: Record<string, unknown>) =>
      identityRpc<Record<string, unknown>>(token, "micro_research_command", {
        p_action: action,
        p_data: data,
      });
    if (body.action === "campaign.create") {
      const id = randomUUID();
      return Response.json(
        await execute(body.action, {
          configuration: body.configuration,
          id,
          accessHash:
            body.configuration.modality === "private"
              ? tokenHash(privateCampaignToken(id))
              : null,
        }),
        { headers: researchHeaders },
      );
    }
    if (body.action === "instrument.freeze") {
      const rows = await identityRest<Array<{ draft: unknown }>>(
        token,
        `micro_research_instruments?id=eq.${body.id}&select=draft&limit=1`,
      );
      if (!rows[0]) throw new AccessError("Instrumento no autorizado.");
      instrumentDefinition.parse(rows[0].draft);
    }
    if (body.action === "instrument.import") {
      const { importTalentInstrument } =
        await import("@/lib/research/adapters");
      const definition = await importTalentInstrument(body.sourceId);
      return Response.json(await execute("instrument.create", { definition }), {
        headers: researchHeaders,
      });
    }
    if (body.action === "invitation.create") {
      const id = randomUUID(),
        value = invitationToken(id, body.campaignId);
      return Response.json(
        await execute(body.action, {
          ...body,
          invitationId: id,
          tokenHash: tokenHash(value),
        }),
        { headers: researchHeaders },
      );
    }
    if (body.action === "review.invite") {
      const value = randomBytes(32).toString("base64url"),
        result = await execute(body.action, {
          ...body,
          tokenHash: tokenHash(value),
        });
      return Response.json(
        { ...result, path: "/microhub/laboratorio/invitacion?token=" + value },
        { headers: researchHeaders },
      );
    }
    if (body.action === "review.accept")
      return Response.json(
        await execute(body.action, { tokenHash: tokenHash(body.token) }),
        { headers: researchHeaders },
      );
    if (body.action === "review.save") {
      const snapshot = await identityRpc<{
        versions: Array<{ id: string; definition: InstrumentDefinition }>;
      }>(token, "micro_research_review_context", { p_version: body.versionId });
      const definition = snapshot.versions[0]?.definition;
      if (!definition)
        throw new AccessError("Versión de revisión no autorizada.");
      if (
        [...Object.keys(body.ratings), ...Object.keys(body.comments)].some(
          (id) => !definition.items.some((i) => i.id === id),
        )
      )
        throw new AccessError(
          "La valoración contiene reactivos ajenos a la versión.",
          400,
        );
      for (const values of Object.values(body.ratings))
        if (
          Object.keys(values).some(
            (k) =>
              !expertCriteria.includes(k as (typeof expertCriteria)[number]),
          )
        )
          throw new AccessError("Criterio de revisión desconocido.", 400);
      if (body.final)
        for (const item of definition.items) {
          const values = body.ratings[item.id];
          if (
            !values ||
            expertCriteria.some((c) => !Number.isInteger(values[c]))
          )
            throw new AccessError(
              "Completa los ocho criterios de cada reactivo usando la escala 1–5.",
              400,
            );
        }
    }
    if (body.action === "analyze") {
      const version = await privateVersion(token, body.versionId),
        data = await dataset(
          token,
          body.campaignId,
          body.versionId,
          2001,
          0,
          false,
          body,
        );
      if (data.total > 2000)
        throw new AccessError(
          "La cohorte supera 2,000 protocolos. Filtra el periodo o utiliza exportaciones por lotes.",
          400,
        );
      const result = analyzeResearch(version.definition, data.rows, {
          campaignId: body.campaignId,
          versionId: body.versionId,
          definitionHash: version.definition_hash,
        }),
        sourceHash = scientificHash({
          scope: result.scope,
          period: { from: body.from ?? null, to: body.to ?? null },
          rows: data.rows,
          algorithm: ANALYSIS_ALGORITHM,
        });
      let id: string;
      try {
        const rows = await supabaseRest<Array<{ id: string }>>(
          "micro_research_analyses",
          {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({
              version_id: body.versionId,
              campaign_id: body.campaignId,
              created_by: identity.user.id,
              method: ANALYSIS_ALGORITHM,
              source_hash: sourceHash,
              result: {
                ...result,
                period: { from: body.from ?? null, to: body.to ?? null },
              },
            }),
          },
        );
        id = rows[0].id;
      } catch (error) {
        if (!(error instanceof SupabaseRestError) || error.code !== "23505")
          throw error;
        const rows = await identityRest<Array<{ id: string }>>(
          token,
          `micro_research_analyses?campaign_id=eq.${body.campaignId}&version_id=eq.${body.versionId}&source_hash=eq.${sourceHash}&select=id&limit=1`,
        );
        if (!rows[0]) throw error;
        id = rows[0].id;
      }
      await identityRpc(token, "micro_research_export_audit", {
        p_campaign: body.campaignId,
        p_version: body.versionId,
        p_format: "analysis-computed",
        p_rows: data.rows.length,
      });
      return Response.json(
        { id, result, sourceHash },
        { headers: researchHeaders },
      );
    }
    if (body.action === "export.qualitative") {
      const version = await privateVersion(token, body.versionId),
        data = await dataset(
          token,
          body.campaignId,
          body.versionId,
          body.pageSize,
          body.page * body.pageSize,
          true,
          body,
        );
      await identityRpc(token, "micro_research_export_audit", {
        p_campaign: body.campaignId,
        p_version: body.versionId,
        p_format: "qualitative-reviewed",
        p_rows: data.rows.length,
        p_authorization: body.authorization,
      });
      return download(
        researchDataCsv(version.definition, data.rows, false, true, {
          campaignId: body.campaignId,
          versionId: body.versionId,
          definitionHash: version.definition_hash,
        }),
        `cualitativo-revisado-pagina-${body.page + 1}.csv`,
      );
    }
    const { action, ...data } = body;
    return Response.json(await execute(action, data), {
      headers: researchHeaders,
    });
  } catch (error) {
    return researchFailure(error);
  }
}
