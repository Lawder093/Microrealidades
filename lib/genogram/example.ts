import type { Genogram, Person } from "./model";
// Datos ficticios y deterministas: la introducción también se renderiza en servidor.
const id = (n: number) =>
  "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const person = (
  n: number,
  x: number,
  y: number,
  generation: number,
  label: string,
  age: number,
  symbol: Person["symbol"],
): Person => ({
  id: id(n),
  x,
  y,
  generation,
  label,
  age,
  symbol,
  gender: "",
  birthDate: "",
  deceased: false,
  deathDate: "",
  reference: false,
  notes: "",
  events: [],
});
export function exampleGenogram(): Genogram {
  const ada = person(1, 0, 0, 0, "Ada", 68, "circle"),
    ari = person(2, -100, 310, 1, "Ari", 43, "circle"),
    noa = person(3, 250, 310, 1, "Noa", 42, "circle"),
    sol = { ...person(4, 80, 620, 2, "Sol", 16, "diamond"), reference: true };
  return {
    format: "microrealidades-genogram",
    schemaVersion: 1,
    id: id(10),
    title: "Ejemplo ficticio · tres generaciones",
    context: "",
    people: [ada, ari, noa, sol],
    relations: [
      {
        id: id(5),
        kind: "parentage",
        parents: [ada.id],
        child: ari.id,
        type: "unspecified",
        unionId: null,
        label: "",
      },
      {
        id: id(6),
        kind: "partnership",
        members: [ari.id, noa.id],
        status: "married",
        since: "",
        until: "",
        label: "",
      },
      {
        id: id(7),
        kind: "parentage",
        parents: [ari.id, noa.id],
        child: sol.id,
        type: "adoptive",
        unionId: id(6),
        label: "",
      },
      {
        id: id(8),
        kind: "emotional",
        from: ada.id,
        to: sol.id,
        style: "care",
        label: "",
      },
    ],
  };
}
