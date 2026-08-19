import type {
  Family,
  Individual,
  RecognizedFamily,
  RecognizedPerson,
  RecognizedTree,
  Sex,
  SpouseRole,
} from "../api/types";
import { buildFullTreeGraph, type TreeGraph } from "./buildGraph";

function toSex(value: string | null | undefined): Sex | undefined {
  if (!value) return undefined;
  const upper = value.trim().toUpperCase();
  if (upper === "M" || upper === "F" || upper === "X" || upper === "U") {
    return upper;
  }
  return undefined;
}

function spouseRole(sex: Sex | undefined, index: number): SpouseRole {
  if (sex === "M") return "HUSB";
  if (sex === "F") return "WIFE";
  return index === 0 ? "HUSB" : "WIFE";
}

export function recognizedPeopleToIndividuals(
  people: RecognizedPerson[],
): Individual[] {
  return people.map((person) => ({
    id: person.tempId,
    xref: person.tempId,
    givenName: person.givenName ?? undefined,
    surname: person.surname ?? undefined,
    sex: toSex(person.sex),
    isLiving: !person.deathDate,
    birthDate: person.birthDate ?? null,
    deathDate: person.deathDate ?? null,
    birthPlace: person.birthPlace ?? null,
  }));
}

export function recognizedFamiliesToFamilies(
  families: RecognizedFamily[],
  peopleById: Map<string, RecognizedPerson>,
): Family[] {
  return families.map((family) => ({
    id: family.tempId,
    xref: family.tempId,
    spouses: family.spouseTempIds.map((individualId, sortOrder) => {
      const person = peopleById.get(individualId);
      const sex = toSex(person?.sex);
      return {
        individualId,
        xref: individualId,
        role: spouseRole(sex, sortOrder),
        givenName: person?.givenName ?? null,
        surname: person?.surname ?? null,
        sortOrder,
      };
    }),
    children: family.childTempIds.map((individualId, sortOrder) => {
      const person = peopleById.get(individualId);
      return {
        individualId,
        xref: individualId,
        givenName: person?.givenName ?? null,
        surname: person?.surname ?? null,
        pedigree: "BIRTH" as const,
        sortOrder,
      };
    }),
    events: [],
  }));
}

/** Map OCR preview payload into the same graph the live tree uses. */
export function buildRecognizedTreeGraph(tree: RecognizedTree): TreeGraph {
  const peopleById = new Map(tree.people.map((p) => [p.tempId, p]));
  const individuals = recognizedPeopleToIndividuals(tree.people);
  const families = recognizedFamiliesToFamilies(tree.families, peopleById);
  // Top-down: ancestors (root) at top, descendants (leaves) below — same as live tree.
  return buildFullTreeGraph(individuals, families);
}