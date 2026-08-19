import type { Datum } from "family-chart";
import type { Family, Individual, Sex, SpouseRole } from "../api/types";

function chartGender(sex?: Sex): "M" | "F" {
  return sex === "F" ? "F" : "M";
}

function emptyRels(): Datum["rels"] {
  return { parents: [], spouses: [], children: [] };
}

/** API people + families → family-chart data (bidirectional rels). */
export function toFamilyChartData(
  individuals: Individual[],
  families: Family[],
): Datum[] {
  const byId = new Map<string, Datum>();
  for (const person of individuals) {
    byId.set(person.id, {
      id: person.id,
      data: {
        gender: chartGender(person.sex),
        "first name": person.givenName ?? "",
        "last name": person.surname ?? "",
        birthday: person.birthDate ?? "",
        death: person.deathDate ?? "",
        birthPlace: person.birthPlace ?? "",
      },
      rels: emptyRels(),
    });
  }

  function ensure(id: string): Datum | undefined {
    return byId.get(id);
  }

  for (const fam of families) {
    const spouseIds = fam.spouses.map((s) => s.individualId);
    for (const id of spouseIds) {
      const person = ensure(id);
      if (!person) continue;
      for (const other of spouseIds) {
        if (other === id) continue;
        if (!person.rels.spouses.includes(other)) person.rels.spouses.push(other);
      }
      for (const child of fam.children) {
        if (!person.rels.children.includes(child.individualId)) {
          person.rels.children.push(child.individualId);
        }
      }
    }
    for (const child of fam.children) {
      const person = ensure(child.individualId);
      if (!person) continue;
      for (const id of spouseIds) {
        if (!person.rels.parents.includes(id)) person.rels.parents.push(id);
      }
    }
  }

  return [...byId.values()];
}

export function personLabelFromDatum(d: Datum): string {
  const first = String(d.data["first name"] ?? "").trim();
  const last = String(d.data["last name"] ?? "").trim();
  return [first, last].filter(Boolean).join(" ") || d.id;
}

export function sexToSpouseRole(sex: Sex | "M" | "F" | undefined): SpouseRole {
  return sex === "F" ? "WIFE" : "HUSB";
}

export function pickFocusPersonId(
  individuals: Individual[],
  families: Family[],
): string | null {
  if (individuals.length === 0) return null;
  if (individuals.some((p) => p.id === "root")) return "root";

  const asParent = new Set<string>();
  const asChild = new Set<string>();
  for (const fam of families) {
    for (const s of fam.spouses) asParent.add(s.individualId);
    for (const c of fam.children) asChild.add(c.individualId);
  }
  const leaves = individuals.filter(
    (p) => asChild.has(p.id) && !asParent.has(p.id),
  );
  const candidates = leaves.length > 0 ? leaves : individuals;

  function parentsOf(id: string): string[] {
    const fam = families.find((f) =>
      f.children.some((c) => c.individualId === id),
    );
    return fam ? fam.spouses.map((s) => s.individualId) : [];
  }

  let bestId = candidates[0].id;
  let bestDepth = -1;
  for (const person of candidates) {
    const dist = new Map<string, number>([[person.id, 0]]);
    const queue = [person.id];
    let maxD = 0;
    while (queue.length) {
      const id = queue.shift()!;
      const d = dist.get(id)!;
      maxD = Math.max(maxD, d);
      for (const p of parentsOf(id)) {
        if (!dist.has(p)) {
          dist.set(p, d + 1);
          queue.push(p);
        }
      }
    }
    if (maxD > bestDepth) {
      bestDepth = maxD;
      bestId = person.id;
    }
  }
  return bestId;
}
