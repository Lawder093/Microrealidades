import { z } from "zod";
export const atsRoles = [
  "administrator",
  "recruiter",
  "evaluator",
  "commercial",
  "supervisor",
  "intern",
  "client",
] as const;
export const defaultStages = [
  "Postulado",
  "Preselección",
  "Contactado",
  "Entrevista con MicroTalento",
  "Evaluación",
  "Validación de referencias",
  "Candidato presentado",
  "Entrevista con el cliente",
  "Seleccionado",
  "Contratado",
  "No seleccionado",
  "Retirado",
];
export const vacancyStates = [
  "draft",
  "pending_authorization",
  "authorized",
  "sourcing",
  "selection",
  "presentation",
  "hiring",
  "partially_filled",
  "filled",
  "suspended",
  "cancelled",
  "closed",
] as const;
export const vacancyStateLabels: Record<
  (typeof vacancyStates)[number],
  string
> = {
  draft: "Borrador",
  pending_authorization: "Pendiente de autorización",
  authorized: "Autorizada",
  sourcing: "En búsqueda",
  selection: "En selección",
  presentation: "En presentación",
  hiring: "En contratación",
  partially_filled: "Parcialmente cubierta",
  filled: "Cubierta",
  suspended: "Suspendida",
  cancelled: "Cancelada",
  closed: "Cerrada",
};
export const profileStateLabels: Record<string, string> = {
  draft: "Borrador",
  review: "En revisión",
  pending_confirmation: "Pendiente de confirmación",
  confirmed: "Confirmado",
  modified: "Modificado",
  needs_confirmation: "Pendiente de nueva confirmación",
  archived: "Archivado",
};
export const vacancyTypes = [
  "Operativo",
  "Masivo",
  "Administrativo",
  "Comercial",
  "Técnico",
  "Especializado",
  "Mandos medios",
  "Ejecutivo",
  "Estratégico",
];
export const clientStates = [
  "Prospecto",
  "Contactado",
  "En negociación",
  "Levantamiento de perfil",
  "Cotización enviada",
  "Servicio autorizado",
  "Cliente activo",
  "Cliente recurrente",
  "No concretado",
  "Inactivo",
];
export const roleLabels: Record<(typeof atsRoles)[number], string> = {
  administrator: "Administrador",
  recruiter: "Reclutador",
  evaluator: "Evaluador",
  commercial: "Responsable comercial",
  supervisor: "Supervisor",
  intern: "Becario",
  client: "Cliente autorizado",
};
const text = z.string().trim().max(6000),
  short = z.string().trim().max(240),
  uuid = z.string().uuid();
export const clientSchema = z
  .object({
    name: short.min(2),
    legalName: short.default(""),
    sector: short.default(""),
    location: short.default(""),
    website: z.union([z.literal(""), z.string().url().max(500)]).default(""),
    status: z.enum(clientStates as [string, ...string[]]).default("Prospecto"),
    notes: text.default(""),
    contacts: z
      .array(
        z.object({
          name: short.min(1),
          role: short.default(""),
          email: z
            .union([z.literal(""), z.string().email().max(254)])
            .default(""),
          phone: short.default(""),
        }),
      )
      .max(30)
      .default([]),
  })
  .strict();
export const vacancySchema = z
  .object({
    clientId: uuid,
    title: short.min(3),
    positions: z.number().int().min(1).max(10000),
    type: z.enum(vacancyTypes as [string, ...string[]]),
    priority: z.enum(["Alta", "Media", "Baja"]),
    location: short.default(""),
    modality: z.enum(["Presencial", "Híbrida", "Remota"]),
    targetDate: z.string().max(40).default(""),
    description: text.default(""),
    stages: z.array(short.min(1)).min(2).max(30).default(defaultStages),
  })
  .strict();
export const applicationSchema = z
  .object({
    name: short.min(2),
    contact: z.string().trim().min(5).max(254),
    contactType: z.enum(["email", "phone"]),
    adult: z.literal(true),
    consent: z.literal(true),
    requestKey: uuid,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.contactType === "email" &&
      !z.string().email().safeParse(data.contact).success
    )
      ctx.addIssue({
        code: "custom",
        message: "Revisa el correo.",
        path: ["contact"],
      });
    if (data.contactType === "phone" && !/^[+\d ()-]{7,30}$/.test(data.contact))
      ctx.addIssue({
        code: "custom",
        message: "Revisa el teléfono.",
        path: ["contact"],
      });
  });
export const leadSchema = z
  .object({
    company: short.min(2),
    name: short.min(2),
    email: z.string().email().max(254),
    phone: short.min(7).max(40),
    positionType: short.min(2),
    positions: z.number().int().min(1).max(10000),
    need: text.min(10),
    consent: z.literal(true),
    requestKey: uuid,
    website: z.literal("").optional(),
  })
  .strict();
export const recordKinds = [
  "interview",
  "evidence",
  "reference",
  "presentation",
  "activity",
  "quote",
  "content",
  "followup",
] as const;
export type AtsRow = { id: string; [key: string]: unknown };
export type AtsSnapshot = {
  capabilities?: Record<string, boolean>;
  clients: AtsRow[];
  vacancies: AtsRow[];
  profiles: AtsRow[];
  templates: AtsRow[];
  applications: AtsRow[];
  candidates: AtsRow[];
  records: AtsRow[];
  hires: AtsRow[];
  events: AtsRow[];
  members: AtsRow[];
  workspaceRoles?: AtsRow[];
  settings?: AtsRow;
  assessmentIndex?: Record<
    string,
    {
      status: string | null;
      completedAt: string | null;
      reportAvailable: boolean;
      summary: number | null;
    }
  >;
  metrics: Record<string, number | null>;
};
export const reviewStatuses = [
  "Cumple",
  "Cumple parcialmente",
  "No cumple",
  "Pendiente de verificar",
  "No aplica",
];
