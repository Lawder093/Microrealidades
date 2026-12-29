/** Metadatos formativos/operativos. No son escalas ni reglas de selección automática. */
export type ProfileValue = string | number | boolean | string[];
export type ProfileData = Record<string, ProfileValue>;
export function profileSignature(value: ProfileData) {
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(value).sort(([a], [b]) => a.localeCompare(b)),
    ),
  );
}
export type ProfileField = {
  key: string;
  label: string;
  type?: "text" | "textarea" | "number" | "boolean" | "list" | "select";
  options?: string[];
  when?: string;
  required?: boolean;
  private?: boolean;
};
const f = (
  key: string,
  label: string,
  type: ProfileField["type"] = "text",
  rest: Partial<ProfileField> = {},
): ProfileField => ({ key, label, type, ...rest });
export const profileSections: {
  id: string;
  title: string;
  fields: ProfileField[];
}[] = [
  {
    id: "general",
    title: "Datos generales de la vacante",
    fields: [
      f("company", "Empresa"),
      f("contact", "Contacto de contratación"),
      f("contactRole", "Puesto del contacto"),
      f("contactEmail", "Correo del contacto"),
      f("contactPhone", "Teléfono del contacto"),
      f("title", "Nombre de la vacante", "text", { required: true }),
      f("positions", "Posiciones solicitadas", "number", { required: true }),
      f("department", "Área o departamento"),
      f("manager", "Jefatura directa"),
      f("supervises", "Tiene personal a cargo", "boolean"),
      f("teamSize", "Personas a cargo", "number", { when: "supervises" }),
      f("reason", "Motivo", "select", {
        options: ["Nueva posición", "Sustitución", "Crecimiento", "Otra"],
      }),
      f("reasonOther", "Detalle del motivo"),
      f("startDate", "Fecha estimada de ingreso"),
      f("priority", "Prioridad", "select", {
        options: ["Alta", "Media", "Baja"],
      }),
    ],
  },
  {
    id: "conditions",
    title: "Condiciones laborales y oferta económica",
    fields: [
      f("grossSalary", "Sueldo mensual bruto", "number"),
      f("netSalary", "Sueldo neto aproximado declarado", "number"),
      f("currency", "Moneda"),
      f("payPeriod", "Esquema de pago", "select", {
        options: ["Semanal", "Quincenal", "Mensual"],
      }),
      f("hasBonuses", "Hay comisiones o bonos", "boolean"),
      f("bonusConditions", "Montos y condiciones", "textarea", {
        when: "hasBonuses",
      }),
      f("legalBenefits", "Prestaciones de ley confirmadas", "list"),
      f("extraBenefits", "Prestaciones superiores confirmadas", "list"),
      f("contractType", "Tipo de contrato", "select", {
        options: ["Indeterminado", "Determinado", "Por proyecto", "Otro"],
      }),
      f("trialPeriod", "Prueba o capacitación"),
      f("schedule", "Horario laboral"),
      f("workingDays", "Días de trabajo"),
      f("restDays", "Días de descanso"),
      f("overtime", "Se requieren horas extra", "boolean"),
      f("overtimeCompensation", "Compensación de horas extra", "textarea", {
        when: "overtime",
      }),
      f("location", "Zona de trabajo"),
      f("address", "Dirección exacta"),
      f("modality", "Modalidad", "select", {
        options: ["Presencial", "Híbrida", "Remota"],
      }),
      f("travel", "Se requiere viajar", "boolean"),
      f("travelFrequency", "Frecuencia de viajes", "text", { when: "travel" }),
      f("commute", "Se requiere trasladarse", "boolean"),
      f("relocation", "Se requiere cambiar de residencia", "boolean"),
    ],
  },
  {
    id: "purpose",
    title: "Objetivo y funciones del puesto",
    fields: [
      f("objective", "Objetivo principal", "textarea", { required: true }),
      f("responsibilities", "Responsabilidades", "list"),
      f("dailyActivities", "Actividades del día a día", "list"),
      f("kpis", "Indicadores de desempeño", "list"),
      f("successEvidence", "Cómo se verificará el desempeño", "textarea"),
      f("tools", "Herramientas, sistemas y equipo", "list"),
    ],
  },
  {
    id: "candidate",
    title: "Perfil relacionado con el desempeño",
    fields: [
      f("education", "Nivel académico"),
      f("degree", "Carrera o especialidad"),
      f("degreeEvidence", "Título o certificado requerido"),
      f("professionalLicense", "Cédula, cuando corresponda"),
      f("training", "Formación complementaria", "list"),
      f("experienceYears", "Años de experiencia requeridos", "number"),
      f("similarExperience", "Experiencia en puestos similares", "textarea"),
      f("industryExperience", "Giro o industria"),
      f("essentialExperience", "Experiencia indispensable", "list"),
      f("basicKnowledge", "Conocimientos básicos", "list"),
      f("specializedKnowledge", "Conocimientos especializados", "list"),
      f("software", "Programas y sistemas", "list"),
      f("languages", "Idiomas y nivel", "list"),
      f("certifications", "Certificaciones y licencias", "list"),
      f(
        "competencies",
        "Competencias, comunicación, liderazgo, negociación y organización",
        "list",
      ),
      f(
        "competencyEvidence",
        "Evidencias o preguntas asociadas a cada competencia",
        "list",
      ),
      f("performanceBehaviors", "Conductas pertinentes al desempeño", "list"),
    ],
  },
  {
    id: "requirements",
    title: "Requisitos indispensables y deseables",
    fields: [
      f(
        "mustRequirements",
        "Requisitos indispensables objetivamente justificados",
        "list",
      ),
      f(
        "requirementCategories",
        "Clasificación de cada requisito: experiencia, escolaridad, conocimiento, certificación, disponibilidad u operativo",
        "list",
      ),
      f(
        "requirementEvidence",
        "Evidencia o validación requerida por requisito",
        "list",
      ),
      f("screeningQuestions", "Preguntas de filtrado para revisión", "list"),
      f("desiredRequirements", "Requisitos deseables y desarrollables", "list"),
      f(
        "objectiveExclusions",
        "Criterios objetivos sujetos a revisión humana",
        "list",
      ),
    ],
  },
  {
    id: "validation",
    title: "Criterios de selección y validación",
    fields: [
      f(
        "documents",
        "Documentos pertinentes y etapa en que se solicitarán",
        "list",
      ),
      f("needsReferences", "Requiere referencias autorizadas", "boolean"),
      f("referenceCount", "Número de referencias", "number", {
        when: "needsReferences",
      }),
      f("referenceStage", "Etapa para referencias", "text", {
        when: "needsReferences",
      }),
      f("referenceOwner", "Responsable de referencias", "text", {
        when: "needsReferences",
      }),
      f(
        "contributionRequest",
        "Solicitud del cliente sobre semanas cotizadas, pendiente de revisión",
        "textarea",
      ),
      f("needsAssessments", "Evaluaciones pertinentes al puesto", "boolean"),
      f(
        "assessmentPurpose",
        "Objetivo y competencias por explorar",
        "textarea",
        { when: "needsAssessments" },
      ),
      f("assessmentStage", "Etapa y responsable de evaluación", "text", {
        when: "needsAssessments",
      }),
      f(
        "socioeconomicRequest",
        "Solicitud de estudio socioeconómico: finalidad, mínimos y responsable; pendiente de autorización",
        "textarea",
      ),
      f("needsTechnical", "Requiere evaluación técnica", "boolean"),
      f("technicalType", "Tipo de evaluación técnica", "text", {
        when: "needsTechnical",
      }),
      f("technicalCompetencies", "Conocimientos evaluados", "list", {
        when: "needsTechnical",
      }),
      f(
        "technicalInstructions",
        "Instrucciones y criterios de revisión",
        "textarea",
        { when: "needsTechnical" },
      ),
      f("technicalOwner", "Responsable de revisión técnica", "text", {
        when: "needsTechnical",
      }),
      f("interviewMode", "Modalidad de entrevista", "select", {
        options: ["Presencial", "Virtual", "Telefónica", "Mixta"],
      }),
      f(
        "otherFilters",
        "Otros filtros relacionados objetivamente con el puesto",
        "list",
      ),
    ],
  },
  {
    id: "process",
    title: "Entrevista y contratación",
    fields: [
      f("interviewers", "Entrevistadores y responsables por etapa", "list"),
      f("stages", "Etapas del proceso", "list"),
      f("interviewCount", "Número de entrevistas", "number"),
      f("interviewFormats", "Modalidad de cada entrevista", "list"),
      f("responseTimes", "Plazos de respuesta por entrevista", "list"),
      f("decisionOwner", "Responsable de la decisión humana final"),
      f("hiringDocuments", "Documentos necesarios al contratar", "list"),
      f("tentativeStart", "Fecha tentativa de ingreso"),
    ],
  },
  {
    id: "search",
    title: "Información adicional para la búsqueda",
    fields: [
      f("targetIndustries", "Empresas o giros orientativos", "list"),
      f("sources", "Fuentes y lugares de reclutamiento", "list"),
      f(
        "unusedSources",
        "Fuentes que no se utilizarán y justificación",
        "list",
      ),
      f("competition", "Competencia directa", "list"),
      f("operationalRequirements", "Requisitos operativos pertinentes", "list"),
      f(
        "candidateInformation",
        "Información que debe conocer la persona antes de postularse",
        "textarea",
      ),
      f(
        "ageRequest",
        "Solicitud de rango de edad: únicamente registro pendiente de revisión; sin filtros activos",
        "textarea",
      ),
      f("searchNotes", "Observaciones adicionales", "textarea"),
    ],
  },
  {
    id: "agreements",
    title: "Acuerdos y confirmación del perfil",
    fields: [
      f("intakeDate", "Fecha del levantamiento"),
      f("authorizationDate", "Fecha declarada de autorización"),
      f("firstPresentation", "Compromiso de primera presentación"),
      f("authorizedConditions", "Sueldo y condiciones autorizadas", "textarea"),
      f("confirmedRequirements", "Requisitos prioritarios confirmados", "list"),
      f("additionalAgreements", "Acuerdos adicionales", "textarea"),
      f("clientResponsible", "Responsable del cliente"),
      f("recruitmentResponsible", "Responsable de reclutamiento"),
      f("agreementNotes", "Observaciones y cambios posteriores", "textarea"),
    ],
  },
];
export const allProfileFields = profileSections.flatMap((s) => s.fields);
export const publishableFields = [
  "company",
  "grossSalary",
  "netSalary",
  "bonusConditions",
  "legalBenefits",
  "extraBenefits",
  "schedule",
  "workingDays",
  "restDays",
  "address",
  "contractType",
  "trialPeriod",
  "travelFrequency",
] as const;
export function validateProfile(value: unknown, confirm = false): ProfileData {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("El levantamiento debe ser un objeto.");
  const result: ProfileData = {};
  for (const [key, v] of Object.entries(value)) {
    const field = allProfileFields.find((f) => f.key === key);
    if (!field) throw Error("Campo de perfil no reconocido.");
    if (field.type === "list") {
      if (
        !Array.isArray(v) ||
        v.length > 80 ||
        v.some((x) => typeof x !== "string" || x.length > 2000)
      )
        throw Error("Revisa la lista " + field.label);
      result[key] = v;
    } else if (field.type === "boolean") {
      if (typeof v !== "boolean") throw Error("Revisa " + field.label);
      result[key] = v;
    } else if (field.type === "number" && v !== "") {
      if (
        typeof v !== "number" ||
        !Number.isFinite(v) ||
        v < 0 ||
        v > 100000000
      )
        throw Error("Número inválido: " + field.label);
      result[key] = v;
    } else {
      if (typeof v !== "string" || v.length > 6000)
        throw Error("Revisa " + field.label);
      if (field.options && v && !field.options.includes(v))
        throw Error("Opción inválida.");
      result[key] = v;
    }
  }
  if (confirm) {
    for (const f of allProfileFields.filter((f) => f.required))
      if (!result[f.key]) throw Error("Completa " + f.label);
    if (
      !Number.isInteger(result.positions) ||
      Number(result.positions) < 1 ||
      Number(result.positions) > 10000
    )
      throw Error("Indica entre 1 y 10000 posiciones.");
  }
  return result;
}
export function profileDifferences(before: ProfileData, after: ProfileData) {
  return allProfileFields
    .filter(
      (f) => JSON.stringify(before[f.key]) !== JSON.stringify(after[f.key]),
    )
    .map((f) => ({
      key: f.key,
      label: f.label,
      before: before[f.key] ?? "",
      after: after[f.key] ?? "",
    }));
}
export const profileNotice =
  "La información recabada será la base para la búsqueda, evaluación y presentación de candidatos. Cualquier modificación en sueldo, horario, funciones o requisitos deberá confirmarse para ajustar el perfil de búsqueda.";
export function publicationDraft(
  profile: ProfileData,
  visibility: Record<string, boolean>,
) {
  const safe: ProfileData = {};
  for (const key of [
    "title",
    "location",
    "modality",
    "objective",
    "responsibilities",
    "mustRequirements",
    "desiredRequirements",
    "candidateInformation",
  ])
    if (profile[key] !== undefined) safe[key] = profile[key];
  for (const key of publishableFields)
    if (visibility[key] === true && profile[key] !== undefined)
      safe[key] = profile[key];
  return safe;
}
export function interviewQuestions(profile: ProfileData) {
  return [
    ...(Array.isArray(profile.mustRequirements)
      ? profile.mustRequirements
      : []
    ).map((r) => ({
      requirement: r,
      question: `¿Qué experiencia o evidencia puedes compartir respecto a: ${r}?`,
    })),
    ...(Array.isArray(profile.competencies) ? profile.competencies : []).map(
      (r) => ({
        requirement: r,
        question: `Describe una situación concreta relacionada con ${r}: situación, tarea, acción y resultado.`,
      }),
    ),
  ];
}
