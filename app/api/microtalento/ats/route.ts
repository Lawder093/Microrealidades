import { z } from "zod";
import { workspaceAccess } from "@/lib/ecosystem-server";
import {
  AccessError,
  accessFailure,
  identityRest,
  identityRpc,
} from "@/lib/micro-id-server";
import {
  atsCommand,
  atsHash,
  atsToken,
  noStore,
  requireAts,
  sameOrigin,
  sealLink,
  openLink,
} from "@/lib/ats/server";
import { clientSchema, vacancySchema, atsRoles } from "@/lib/ats/schema";
import { validateProfile } from "@/lib/ats/profile";
import { validateRecord } from "@/lib/ats/records";
import { batteryTestCatalog } from "@/lib/psychometric-battery-public";
import { currentAssignmentId } from "@/lib/evaluacion/revisiones";
export async function GET(request: Request) {
  try {
    requireAts();
    const { token, workspace } = await workspaceAccess(request);
    const url = new URL(request.url),
      client = url.searchParams.get("client"),
      vacancy = url.searchParams.get("vacancy");
    if (url.searchParams.get("access") === "1") {
      const capabilities = await identityRpc<Record<string, boolean>>(
        token,
        "micro_ats_capabilities",
        { p_workspace: workspace.id, p_client: null },
      );
      const legacyAllowed = await identityRpc<boolean>(
        token,
        "micro_ats_legacy_workspace_allowed",
        { p_workspace: workspace.id },
      );
      return Response.json(
        { allowed: Object.values(capabilities).some(Boolean), legacyAllowed },
        { headers: noStore },
      );
    }
    for (const x of [client, vacancy])
      if (x && !z.string().uuid().safeParse(x).success)
        throw new AccessError("Filtro inválido.", 400);
    const [value, index, limited, capabilities] = await Promise.all([
      identityRpc<Record<string, unknown>>(token, "micro_ats_snapshot", {
        p_workspace: workspace.id,
        p_client: client,
        p_vacancy: vacancy,
      }),
      identityRpc<{ items: unknown; metrics: Record<string, number> }>(
        token,
        "micro_ats_assessment_index",
        { p_workspace: workspace.id, p_client: client, p_vacancy: vacancy },
      ),
      identityRpc<Array<{ id: string }>>(token, "micro_ats_limited_records", {
        p_workspace: workspace.id,
      }),
      identityRpc<Record<string, boolean>>(token, "micro_ats_capabilities", {
        p_workspace: workspace.id,
        p_client: client,
      }),
    ]);
    const records = Array.from(
      new Map(
        [...(value.records as Array<{ id: string }>), ...limited].map((r) => [
          r.id,
          r,
        ]),
      ).values(),
    );
    return Response.json(
      {
        ...value,
        capabilities,
        records,
        assessmentIndex: index.items,
        metrics: {
          ...(value.metrics as Record<string, unknown>),
          ...index.metrics,
        },
      },
      { headers: noStore },
    );
  } catch (e) {
    return accessFailure(e);
  }
}
export async function POST(request: Request) {
  try {
    requireAts();
    sameOrigin(request);
    const { token, workspace } = await workspaceAccess(request);
    const body = await request.json();
    if (
      !body ||
      typeof body.action !== "string" ||
      !body.data ||
      JSON.stringify(body).length > 350000
    )
      throw new AccessError("Solicitud inválida.", 400);
    const action = body.action;
    let data: Record<string, unknown> = { ...body.data };
    if (action === "task.progress") {
      await identityRpc(token, "micro_ats_task_progress", {
        p_record: z.string().uuid().parse(data.id),
        p_expected: z.number().int().parse(data.expected),
        p_status: z.string().parse(data.status),
        p_evidence: z.string().max(6000).parse(data.evidence),
      });
      return Response.json({ ok: true }, { headers: noStore });
    }
    if (action === "client.create") data = clientSchema.parse(data);
    else if (action === "client.save") {
      const source = data.data as Record<string, unknown>;
      data = {
        ...data,
        data: clientSchema.parse(
          Object.fromEntries(
            Object.entries(source).filter(([key]) =>
              [
                "name",
                "legalName",
                "sector",
                "location",
                "website",
                "status",
                "notes",
                "contacts",
              ].includes(key),
            ),
          ),
        ),
      };
    } else if (action === "vacancy.create") data = vacancySchema.parse(data);
    else if (action === "vacancy.stages") {
      data.stages = z
        .array(z.string().trim().min(1).max(240))
        .min(2)
        .max(30)
        .parse(data.stages);
    } else if (action === "profile.save") {
      z.string().uuid().parse(data.requestKey);
      data.definition = validateProfile(data.definition);
    } else if (action === "profile.confirm") {
      const rows = await identityRest<Array<{ profile_draft: unknown }>>(
        token,
        `micro_ats_vacancies?id=eq.${z.string().uuid().parse(data.id)}&workspace_id=eq.${workspace.id}&select=profile_draft`,
      );
      if (!rows[0]) throw new AccessError("Perfil no disponible.", 404);
      validateProfile(rows[0].profile_draft, true);
    } else if (action === "template.save") {
      const definition = z
        .record(z.string(), z.unknown())
        .parse(data.definition);
      if (data.kind === "profile")
        definition.profile = validateProfile(definition.profile);
      if (data.kind === "battery") {
        const tests = z
          .array(
            z
              .object({
                testId: z.string(),
                required: z.boolean().default(true),
              })
              .strict(),
          )
          .min(1)
          .max(8)
          .parse(definition.tests);
        for (const test of tests)
          if (
            !batteryTestCatalog.some(
              (t) => currentAssignmentId(t.id) === test.testId,
            )
          )
            throw new AccessError("Prueba no reconocida.", 400);
        if (new Set(tests.map((t) => t.testId)).size !== tests.length)
          throw new AccessError("No repitas una prueba.", 400);
        definition.tests = tests;
        definition.minutes = z
          .number()
          .int()
          .min(1)
          .max(240)
          .parse(definition.minutes);
      }
      data.definition = definition;
    } else if (action === "record.save")
      data.data = validateRecord(String(data.kind), data.data);
    else if (action === "member.set" || action === "workspace.role.set")
      z.enum(atsRoles).parse(data.role);
    if (action === "vacancy.copy-link") {
      const id = z.string().uuid().parse(data.id),
        clientId = z.string().uuid().parse(data.clientId);
      if (
        !(await identityRpc<boolean>(token, "micro_ats_can", {
          p_client: clientId,
          p_permission: "profiles",
        }))
      )
        throw new AccessError("No puedes consultar esta liga.");
      const rows = await identityRest<Array<{ link_secret: string | null }>>(
        token,
        `micro_ats_vacancies?id=eq.${id}&client_id=eq.${clientId}&workspace_id=eq.${workspace.id}&select=link_secret`,
      );
      if (!rows[0]?.link_secret)
        throw new AccessError("Genera primero la liga del proceso.", 409);
      return Response.json(
        {
          privateLink: `/microtalento/postular/${openLink(rows[0].link_secret)}`,
        },
        { headers: noStore },
      );
    }
    let privateLink: string | undefined;
    if (action === "vacancy.link" && data.regenerate === true) {
      const raw = atsToken();
      data.tokenHash = atsHash(raw);
      data.tokenSecret = sealLink(raw);
      privateLink = `/microtalento/postular/${raw}`;
      delete data.regenerate;
    }
    const result = await atsCommand(token, workspace.id, action, data);
    return Response.json(
      { ...result, ...(privateLink ? { privateLink } : {}) },
      { headers: noStore },
    );
  } catch (e) {
    return e instanceof z.ZodError
      ? Response.json(
          {
            error: "Revisa los campos indicados.",
            fields: e.issues.map((i) => i.path.join(".")),
          },
          { status: 400, headers: noStore },
        )
      : e instanceof Error && !(e instanceof AccessError)
        ? Response.json({ error: e.message }, { status: 400, headers: noStore })
        : accessFailure(e);
  }
}
