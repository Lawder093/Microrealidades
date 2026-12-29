"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useEcosystem } from "@/components/ecosystem-provider";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import { defaultStages, type AtsSnapshot, type AtsRow } from "@/lib/ats/schema";
import { recordDefinitions, fieldLabels } from "@/lib/ats/records";
import { agencyPdf, downloadAgencyFile } from "@/lib/ats/pdf";
import { type AgencyMutation } from "./profile-editor";
import { str, object, value } from "./helpers";
export function useAtsWorkspace() {
  const { workspaceFetch, workspaceId, data: context } = useEcosystem(),
    { session } = useMicrohubAuth();
  const [templateEditing, setTemplateEditing] = useState<AtsRow | null>(null),
    [templateBase, setTemplateBase] = useState<Record<string, unknown>>({});
  const [inventory, setInventory] = useState<{
    clients: AtsRow[];
    vacancies: AtsRow[];
  }>({ clients: [], vacancies: [] });
  const [snapshot, setSnapshot] = useState<AtsSnapshot | null>(null),
    [view, setView] = useState("overview"),
    [clientId, setClient] = useState(""),
    [vacancyId, setVacancy] = useState(""),
    [applicationId, setApplication] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [query, setQuery] = useState(""),
    [board, setBoard] = useState(false),
    [recordKind, setRecordKind] =
      useState<keyof typeof recordDefinitions>("interview"),
    [recordDraft, setRecordDraft] = useState<Record<string, string | boolean>>(
      {},
    ),
    [selected, setSelected] = useState<string[]>([]),
    [bulkStage, setBulkStage] = useState(""),
    [templateTests, setTemplateTests] = useState<string[]>([]),
    [optionalTests, setOptionalTests] = useState<string[]>([]),
    [profileEditorId, setProfileEditor] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await workspaceFetch(
        "/api/microtalento/ats" +
          (clientId || vacancyId
            ? "?" +
              new URLSearchParams({
                ...(clientId ? { client: clientId } : {}),
                ...(vacancyId ? { vacancy: vacancyId } : {}),
              }).toString()
            : ""),
      );
      const d = await r.json();
      if (!r.ok) throw Error(d.error || "No se pudo cargar la agencia.");
      setSnapshot(d);
      const lostClient =
        clientId && !d.clients.some((c: AtsRow) => c.id === clientId);
      if (lostClient) {
        setClient("");
        setVacancy("");
        setProfileEditor("");
        setApplication("");
      }
      setInventory((previous) =>
        lostClient || (!clientId && !vacancyId)
          ? { clients: d.clients, vacancies: d.vacancies }
          : {
              clients: Array.from(
                new Map(
                  [...previous.clients, ...d.clients].map((x: AtsRow) => [
                    x.id,
                    x,
                  ]),
                ).values(),
              ),
              vacancies: Array.from(
                new Map(
                  [...previous.vacancies, ...d.vacancies].map((x: AtsRow) => [
                    x.id,
                    x,
                  ]),
                ).values(),
              ),
            },
      );
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [workspaceFetch, clientId, vacancyId]);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);
  const mutate: AgencyMutation = async (action, data, refresh = true) => {
    setBusy(true);
    try {
      const r = await workspaceFetch("/api/microtalento/ats", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, data }),
      });
      const result = await r.json();
      if (!r.ok) throw Error(result.error || "No se pudo completar la acción.");
      if (refresh) await load();
      setNotice("Operación registrada correctamente.");
      return result;
    } catch (e) {
      setError((e as Error).message);
      throw e;
    } finally {
      setBusy(false);
    }
  };
  const perform = (action: string, data: Record<string, unknown>) =>
    void mutate(action, data).catch(() => {});
  const clients = inventory.clients.length
      ? inventory.clients
      : (snapshot?.clients ?? []),
    allVacancies = inventory.vacancies.length
      ? inventory.vacancies
      : (snapshot?.vacancies ?? []),
    vacancies = allVacancies.filter(
      (v) => !clientId || v.client_id === clientId,
    ),
    vacancy = allVacancies.find((v) => v.id === vacancyId),
    candidates = snapshot?.candidates ?? [],
    allApplications = snapshot?.applications ?? [],
    applications = allApplications.filter(
      (a) =>
        (!clientId || a.client_id === clientId) &&
        (!vacancyId || a.vacancy_id === vacancyId) &&
        (!query ||
          [a.id, candidates.find((c) => c.id === a.candidate_id)?.name].some(
            (x) => str(x).toLowerCase().includes(query.toLowerCase()),
          )),
    ),
    application = allApplications.find((a) => a.id === applicationId),
    client = clients.find((c) => c.id === clientId),
    records = (snapshot?.records ?? []).filter(
      (r) =>
        (!clientId || r.client_id === clientId) &&
        (!vacancyId || r.vacancy_id === vacancyId) &&
        (!applicationId || r.application_id === applicationId),
    );
  const stages = vacancy
    ? ((object(vacancy.data).stages as string[]) ?? defaultStages)
    : defaultStages;
  const name = (a: AtsRow) =>
    str(candidates.find((c) => c.id === a.candidate_id)?.name) || a.id;
  function exportRecord(r: AtsRow) {
    const d = object(r.data);
    downloadAgencyFile(
      `microtalento-${r.kind}-${r.id}.pdf`,
      agencyPdf(
        recordDefinitions[str(r.kind) as keyof typeof recordDefinitions]
          ?.label ?? "Registro operativo",
        [
          `Identificador: ${r.id}`,
          `Cliente: ${clients.find((c) => c.id === r.client_id)?.name ?? ""}`,
          `Registro: ${r.created_at}`,
          ...Object.entries(d).map(
            ([k, v]) =>
              `${fieldLabels[k] ?? k}: ${Array.isArray(v) ? v.map((x) => (typeof x === "object" ? str(x.name) : str(x))).join(" · ") : str(v)}`,
          ),
          "Documento operativo sujeto a revisión profesional. No constituye diagnóstico ni decisión automática.",
        ],
      ),
      "application/pdf",
    );
  }
  async function createClient(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const r = await mutate("client.create", {
        name: value(f, "name"),
        sector: value(f, "sector"),
        location: value(f, "location"),
        status: value(f, "status"),
        contacts: value(f, "contact")
          ? [
              {
                name: value(f, "contact"),
                role: value(f, "role"),
                email: value(f, "email"),
                phone: value(f, "phone"),
              },
            ]
          : [],
      });
      setClient(str(r.id));
    } catch {}
  }
  async function createVacancy(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const r = await mutate("vacancy.create", {
        clientId,
        title: value(f, "title"),
        positions: Number(f.get("positions")),
        type: value(f, "type"),
        priority: value(f, "priority"),
        location: value(f, "location"),
        modality: value(f, "modality"),
        targetDate: value(f, "targetDate"),
        stages: value(f, "stages")
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setVacancy(str(r.id));
      setProfileEditor(str(r.id));
    } catch {}
  }
  async function createTemplate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const result = await mutate("template.save", {
        kind: "battery",
        ...(templateEditing
          ? {
              id: templateEditing.id,
              expected: templateEditing.current_revision,
            }
          : {}),
        name: value(f, "name"),
        reason: value(f, "reason"),
        shared: f.get("shared") === "on",
        definition: {
          minutes: Number(f.get("minutes")),
          instructions: value(f, "instructions"),
          tests: templateTests.map((id) => ({
            testId: id,
            required: !optionalTests.includes(id),
          })),
        },
      });
      setTemplateEditing((current) =>
        current ? { ...current, current_revision: result.revision } : null,
      );
    } catch {}
  }
  async function move(a: AtsRow, stage: string) {
    await mutate(
      "application.move",
      {
        clientId: a.client_id,
        id: a.id,
        expected: a.revision,
        stage,
        note: "Cambio manual de etapa",
      },
      false,
    );
  }

  const capabilities = snapshot?.capabilities ?? {};
  const allowedViews = [
    "overview",
    ...(capabilities.create_client || capabilities.crm ? ["clients"] : []),
    ...(capabilities.profiles || capabilities.crm || capabilities.people
      ? ["vacancies"]
      : []),
    ...(capabilities.templates ? ["templates"] : []),
    ...(capabilities.people ? ["applications"] : []),
    ...(capabilities.records ||
    capabilities.tasks ||
    capabilities.shared ||
    capabilities.commercial
      ? ["records"]
      : []),
    ...(capabilities.manage ? ["team"] : []),
  ];
  return {
    templateEditing,
    setTemplateEditing,
    templateBase,
    setTemplateBase,
    capabilities,
    allowedViews,
    workspaceFetch,
    workspaceId,
    context,
    session,
    inventory,
    setInventory,
    snapshot,
    setSnapshot,
    view: allowedViews.includes(view) ? view : "overview",
    setView,
    clientId,
    setClient,
    vacancyId,
    setVacancy,
    applicationId,
    setApplication,
    error,
    setError,
    notice,
    setNotice,
    loading,
    setLoading,
    busy,
    setBusy,
    query,
    setQuery,
    board,
    setBoard,
    recordKind,
    setRecordKind,
    recordDraft,
    setRecordDraft,
    selected,
    setSelected,
    bulkStage,
    setBulkStage,
    templateTests,
    setTemplateTests,
    optionalTests,
    setOptionalTests,
    profileEditorId,
    setProfileEditor,
    load,
    mutate,
    perform,
    clients,
    allVacancies,
    vacancies,
    vacancy,
    candidates,
    allApplications,
    applications,
    application,
    client,
    records,
    stages,
    name,
    exportRecord,
    createClient,
    createVacancy,
    createTemplate,
    move,
  };
}
export type AgencyWorkspaceModel = ReturnType<typeof useAtsWorkspace>;
