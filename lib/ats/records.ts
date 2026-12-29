export const recordDefinitions = {
  interview: {
    label: "Cédula de entrevista",
    fields: [
      "title",
      "profileQuestions",
      "scheduledAt",
      "interviewer",
      "modality",
      "status",
      "experience",
      "responsibilities",
      "achievements",
      "transitionContext",
      "evidence",
      "pendingVerification",
      "starSituation",
      "starTask",
      "starAction",
      "starResult",
      "technicalReview",
      "competency",
      "evidenceRating",
      "salaryExpectation",
      "availability",
      "strengths",
      "questionsToExplore",
      "humanRecommendation",
      "nextAction",
    ],
  },
  evidence: {
    label: "Matriz de requisitos",
    fields: [
      "title",
      "requirement",
      "status",
      "evidence",
      "source",
      "reviewer",
      "reviewedAt",
      "nextAction",
    ],
  },
  reference: {
    label: "Referencia laboral autorizada",
    fields: [
      "title",
      "contact",
      "company",
      "professionalRelationship",
      "position",
      "period",
      "functions",
      "verifiedAt",
      "method",
      "responsible",
      "status",
      "observations",
      "consentEvidence",
    ],
  },
  presentation: {
    label: "Presentación de candidatos",
    fields: [
      "title",
      "professionalSummary",
      "experience",
      "education",
      "competencies",
      "requirementEvidence",
      "availability",
      "salaryExpectation",
      "pendingVerification",
      "authorizedEvaluationSummary",
      "recipient",
      "presentedAt",
      "status",
      "feedback",
      "nextAction",
    ],
  },
  activity: {
    label: "Actividad y seguimiento",
    fields: [
      "title",
      "description",
      "assignee",
      "priority",
      "startsAt",
      "dueAt",
      "status",
      "evidence",
      "dependencies",
      "observations",
    ],
  },
  quote: {
    label: "Cotización",
    fields: [
      "title",
      "service",
      "positions",
      "feeBasis",
      "authorizedDiscount",
      "amount",
      "approvedTaxConfiguration",
      "advance",
      "balance",
      "guaranteeTerms",
      "deadlines",
      "validUntil",
      "status",
      "observations",
      "paymentReference",
    ],
  },
  content: {
    label: "Contenido orgánico",
    fields: [
      "title",
      "channel",
      "format",
      "assignee",
      "plannedAt",
      "publishedAt",
      "status",
      "draftText",
      "publicationUrl",
      "metrics",
      "observations",
    ],
  },
  followup: {
    label: "Seguimiento de contratación",
    fields: [
      "title",
      "dueAt",
      "responsible",
      "status",
      "observations",
      "nextAction",
    ],
  },
} as const;
export function recordFieldOptions(
  kind: string,
  key: string,
): readonly string[] | undefined {
  if (key === "priority") return ["Alta", "Media", "Baja"];
  if (key === "modality")
    return ["Presencial", "Virtual", "Telefónica", "Mixta"];
  if (key === "channel")
    return ["MicroRealidades", "MicroTalento", "Reclutamiento Nacional"];
  if (key === "format")
    return [
      "Vacante",
      "Consejos para candidatos",
      "Orientación laboral",
      "Contenido para empresas",
      "Entrevistas",
      "CV",
      "Reel",
      "Historia",
      "Humor laboral respetuoso",
    ];
  if (key === "evidenceRating")
    return [
      "Sin evidencia suficiente",
      "Evidencia inicial",
      "Evidencia parcial",
      "Evidencia consistente",
      "Evidencia sólida",
      "No evaluado",
      "No aplica",
    ];
  if (key === "status")
    return (
      {
        activity: [
          "Pendiente",
          "En curso",
          "Bloqueada",
          "En revisión",
          "Completada",
        ],
        evidence: [
          "Cumple",
          "Cumple parcialmente",
          "No cumple",
          "Pendiente de verificar",
          "No aplica",
        ],
        reference: [
          "Pendiente",
          "Contacto realizado",
          "Verificada",
          "No localizada",
          "Información insuficiente",
          "No aplica",
        ],
        interview: [
          "Borrador",
          "Programada",
          "Realizada",
          "En revisión",
          "Finalizada",
          "Cancelada",
        ],
        presentation: [
          "Borrador",
          "Presentada",
          "Pendiente de respuesta",
          "Con retroalimentación",
          "Concluida",
        ],
        quote: [
          "Borrador",
          "En revisión",
          "Enviada",
          "Autorizada",
          "No aceptada",
          "Vencida",
        ],
        content: [
          "Borrador",
          "En revisión",
          "Programado",
          "Publicado",
          "Archivado",
        ],
        followup: [
          "Pendiente",
          "En curso",
          "Bloqueada",
          "En revisión",
          "Completada",
        ],
      } as Record<string, string[]>
    )[kind];
  return undefined;
}
export const fieldLabels: Record<string, string> = {
  competency: "Competencia explorada",
  evidenceRating: "Valoración basada en evidencia",
  profileQuestions: "Preguntas base según requisitos y competencias",
  title: "Título",
  scheduledAt: "Fecha y hora",
  interviewer: "Entrevistador",
  modality: "Modalidad",
  status: "Estado",
  experience: "Experiencia relevante",
  responsibilities: "Funciones y responsabilidades",
  achievements: "Logros y resultados",
  transitionContext: "Contexto de transiciones laborales",
  evidence: "Evidencia cualitativa",
  pendingVerification: "Pendiente de verificar",
  starSituation: "STAR · Situación",
  starTask: "STAR · Tarea",
  starAction: "STAR · Acción",
  starResult: "STAR · Resultado",
  technicalReview: "Revisión técnica",
  salaryExpectation: "Expectativa económica declarada",
  availability: "Disponibilidad",
  strengths: "Fortalezas observadas",
  questionsToExplore: "Aspectos por explorar",
  humanRecommendation: "Recomendación humana editable",
  nextAction: "Siguiente acción",
  requirement: "Requisito relacionado con el puesto",
  source: "Fuente",
  reviewer: "Revisor",
  reviewedAt: "Fecha de revisión",
  contact: "Contacto autorizado",
  company: "Empresa",
  professionalRelationship: "Relación profesional",
  position: "Puesto",
  period: "Periodo",
  functions: "Funciones relevantes",
  verifiedAt: "Fecha de verificación",
  method: "Método de contacto",
  responsible: "Responsable",
  observations: "Observaciones pertinentes",
  consentEvidence: "Evidencia de autorización",
  professionalSummary: "Resumen profesional",
  education: "Escolaridad",
  competencies: "Competencias",
  requirementEvidence: "Evidencias de cumplimiento",
  authorizedEvaluationSummary:
    "Síntesis de evaluaciones autorizada para compartir",
  recipient: "Receptor del cliente",
  presentedAt: "Fecha de presentación",
  feedback: "Retroalimentación",
  description: "Descripción",
  assignee: "Micro ID del responsable",
  priority: "Prioridad",
  startsAt: "Inicio",
  dueAt: "Fecha límite",
  dependencies: "Dependencias",
  service: "Tipo de servicio",
  positions: "Posiciones",
  feeBasis: "Base de honorarios aprobada",
  authorizedDiscount: "Descuento autorizado",
  amount: "Importe acordado",
  approvedTaxConfiguration: "Impuestos: referencia de configuración aprobada",
  advance: "Anticipo registrado manualmente",
  balance: "Saldo registrado manualmente",
  guaranteeTerms: "Garantía contratada",
  deadlines: "Plazos",
  validUntil: "Vigencia",
  paymentReference: "Referencia manual de pago/facturación",
  channel: "Canal",
  format: "Formato",
  plannedAt: "Publicación prevista",
  publishedAt: "Fecha efectiva",
  draftText: "Texto borrador",
  publicationUrl: "Enlace publicado",
  metrics: "Métricas observadas",
};
export function validateRecord(
  kind: string,
  value: unknown,
): Record<string, string | boolean> {
  const definition = recordDefinitions[kind as keyof typeof recordDefinitions];
  if (
    !definition ||
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  )
    throw Error("Registro no reconocido.");
  const out: Record<string, string | boolean> = {};
  for (const [key, v] of Object.entries(value)) {
    if (kind === "reference" && key === "consent") {
      if (v !== true) throw Error("Registra la autorización.");
      out[key] = true;
      continue;
    }
    if (
      !(definition.fields as readonly string[]).includes(key) ||
      typeof v !== "string" ||
      v.length > 6000
    )
      throw Error("Campo de registro inválido.");
    out[key] = v;
  }
  if (typeof out.title !== "string" || out.title.trim().length < 3)
    throw Error("Escribe el título del registro.");
  if (
    kind === "reference" &&
    (out.consent !== true ||
      String(out.consentEvidence ?? "").trim().length < 5)
  )
    throw Error("Documenta el consentimiento para la verificación.");
  return out;
}
