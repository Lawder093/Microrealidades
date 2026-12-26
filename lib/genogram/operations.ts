import {
  genogramSchema,
  newPerson,
  LIMITS,
  type Genogram,
  type Person,
  type Relation,
} from "./model";
import { personBox } from "./geometry";
export function checkGraph(g: Genogram) {
  const parsed = genogramSchema.safeParse(g);
  if (!parsed.success)
    throw Error(
      parsed.error.issues[0]?.message ?? "No se pudo aplicar el cambio.",
    );
  if (
    new TextEncoder().encode(JSON.stringify(parsed.data) + "\n").length >
    LIMITS.fileBytes
  )
    throw Error(
      "El documento supera 2 MB. Conserva una copia y reduce las observaciones o acontecimientos antes de añadir más datos.",
    );
  return parsed.data;
}
export function addPerson(g: Genogram, p: Person) {
  if (g.people.length >= LIMITS.people)
    throw Error("El editor admite hasta 150 personas por archivo.");
  return checkGraph({ ...g, people: [...g.people, p] });
}
export function freePosition(g: Genogram, preferred: { x: number; y: number }) {
  const base = {
    x: Math.max(-18000, Math.min(18000, preferred.x)),
    y: Math.max(-18000, Math.min(18000, preferred.y)),
  };
  for (let ring = 0; ring < 8; ring++) {
    for (let i = -ring; i <= ring; i++)
      for (let j = -ring; j <= ring; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
        const x = base.x + i * 260,
          y = base.y + j * 250;
        if (
          !g.people.some((p) => {
            const b = personBox(p);
            return (
              x < b.x + b.width + 25 &&
              x + 235 > b.x &&
              y < b.y + b.height + 25 &&
              y + 165 > b.y
            );
          })
        )
          return { x, y };
      }
  }
  return base;
}
export function editPerson(g: Genogram, id: string, patch: Partial<Person>) {
  return checkGraph({
    ...g,
    people: g.people.map((p) =>
      p.id === id
        ? { ...p, ...patch, id }
        : patch.reference
          ? { ...p, reference: false }
          : p,
    ),
  });
}
export function deletePerson(g: Genogram, id: string) {
  const kept = g.relations.flatMap<Relation>((r) => {
    if (r.kind === "partnership") return r.members.includes(id) ? [] : [r];
    if (r.kind === "emotional") return r.from === id || r.to === id ? [] : [r];
    const parents = r.parents.filter((p) => p !== id);
    return r.child === id || parents.length === 0 ? [] : [{ ...r, parents }];
  });
  const ids = new Set(kept.map((r) => r.id));
  return {
    ...g,
    people: g.people.filter((p) => p.id !== id),
    relations: kept.map((r) =>
      r.kind === "parentage" && r.unionId && !ids.has(r.unionId)
        ? { ...r, unionId: null }
        : r,
    ),
  };
}
export function addRelation(g: Genogram, r: Relation) {
  return checkGraph({ ...g, relations: [...g.relations, r] });
}
export function editRelation(g: Genogram, r: Relation) {
  return checkGraph({
    ...g,
    relations: g.relations.map((v) => (v.id === r.id ? r : v)),
  });
}
export function deleteRelation(g: Genogram, id: string) {
  return {
    ...g,
    relations: g.relations
      .filter((r) => r.id !== id)
      .map((r) =>
        r.kind === "parentage" && r.unionId === id
          ? { ...r, unionId: null }
          : r,
      ),
  };
}
export function addRelative(
  g: Genogram,
  id: string,
  kind: "child" | "partner" | "parent" | "sibling",
): { graph: Genogram; person: Person } {
  const p = g.people.find((p) => p.id === id);
  if (!p) throw Error("Selecciona una persona.");
  let person: Person, relation: Relation;
  if (kind === "child") {
    person = newPerson(
      p.x,
      p.y + 240,
      "diamond",
      Math.min(20, p.generation + 1),
    );
    relation = {
      id: crypto.randomUUID(),
      kind: "parentage",
      parents: [id],
      child: person.id,
      type: "unspecified",
      unionId: null,
      label: "",
    };
  } else if (kind === "partner") {
    person = newPerson(p.x + 250, p.y, "diamond", p.generation);
    relation = {
      id: crypto.randomUUID(),
      kind: "partnership",
      members: [id, person.id],
      status: "union",
      label: "",
      since: "",
      until: "",
    };
  } else if (kind === "parent") {
    person = newPerson(
      p.x,
      p.y - 240,
      "diamond",
      Math.max(-20, p.generation - 1),
    );
    relation = {
      id: crypto.randomUUID(),
      kind: "parentage",
      parents: [person.id],
      child: id,
      type: "unspecified",
      unionId: null,
      label: "",
    };
  } else {
    const origin = g.relations.find(
      (r) => r.kind === "parentage" && r.child === id,
    );
    if (!origin || origin.kind !== "parentage")
      throw Error(
        "Primero añade explícitamente una persona progenitora o de crianza compartida. No se inventarán datos familiares.",
      );
    person = newPerson(p.x + 250, p.y, "diamond", p.generation);
    relation = { ...origin, id: crypto.randomUUID(), child: person.id };
  }
  person = { ...person, ...freePosition(g, person) };
  return { graph: addRelation(addPerson(g, person), relation), person };
}
/** Cambia posiciones solo por solicitud explícita. No infiere generaciones de edad o género. */
export function arrangeGenerations(g: Genogram): Genogram {
  const levels = new Map(g.people.map((p) => [p.id, p.generation])),
    parental = g.relations.filter((r) => r.kind === "parentage");
  for (let iteration = 0; iteration < g.people.length; iteration++) {
    let changed = false;
    for (const r of parental) {
      if (r.kind !== "parentage") continue;
      const level = Math.max(...r.parents.map((id) => levels.get(id) ?? 0)) + 1;
      if ((levels.get(r.child) ?? 0) < level) {
        levels.set(r.child, level);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const rows = new Map<number, Person[]>();
  for (const p of g.people) {
    const level = levels.get(p.id)!;
    rows.set(level, [...(rows.get(level) ?? []), p]);
  }
  if ([...levels.values()].some((v) => v > 20))
    throw Error(
      "La organización automática admite niveles de −20 a 20. Revisa los niveles iniciales antes de organizar.",
    );
  const biggest = Math.max(1, ...[...rows.values()].map((r) => r.length));
  const positions = new Map<
    string,
    { x: number; y: number; generation: number }
  >();
  let y = 0;
  for (const [level, row] of [...rows].sort(([a], [b]) => a - b)) {
    row.sort((a, b) => a.x - b.x);
    row.forEach((p, i) =>
      positions.set(p.id, {
        x: (i + (biggest - row.length) / 2 - (biggest - 1) / 2) * 260,
        y,
        generation: level,
      }),
    );
    y += Math.max(...row.map((p) => personBox(p).height)) + 125;
  }
  return checkGraph({
    ...g,
    people: g.people.map((p) => ({
      ...p,
      ...positions.get(p.id)!,
      y: positions.get(p.id)!.y - y / 2,
    })),
  });
}
