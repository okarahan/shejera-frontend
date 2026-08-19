import { formatData, type Datum } from "family-chart";
import { api } from "../api/client";
import type { Family, Individual, Sex } from "../api/types";
import { sexToSpouseRole } from "./toFamilyChartData";

type ChartDatum = Datum & {
  to_add?: boolean;
  unknown?: boolean;
  _new_rel_data?: unknown;
};

function isPersistable(d: ChartDatum): boolean {
  return !d.to_add && !d.unknown && !d._new_rel_data;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isServerId(id: string): boolean {
  return UUID_RE.test(id);
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toSex(gender: unknown): Sex {
  return gender === "F" ? "F" : "M";
}

function spouseKey(ids: string[]): string {
  return [...ids].sort().join("|");
}

interface DesiredFamily {
  spouses: string[];
  children: string[];
}

function familiesFromChart(data: Datum[]): DesiredFamily[] {
  const byId = new Map(data.map((d) => [d.id, d]));
  const seen = new Set<string>();
  const out: DesiredFamily[] = [];

  for (const person of data) {
    const spouses = (person.rels.spouses ?? []).filter((id) => byId.has(id));
    if (spouses.length === 0) {
      const kids = (person.rels.children ?? []).filter((id) => {
        const child = byId.get(id);
        const parents = child?.rels.parents ?? [];
        return (
          parents.includes(person.id) &&
          parents.filter((p) => byId.has(p)).length === 1
        );
      });
      if (kids.length === 0) continue;
      const key = spouseKey([person.id]);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ spouses: [person.id], children: kids });
      continue;
    }
    for (const spouseId of spouses) {
      const key = spouseKey([person.id, spouseId]);
      if (seen.has(key)) continue;
      seen.add(key);
      const spouse = byId.get(spouseId);
      const kids = [
        ...new Set([
          ...(person.rels.children ?? []),
          ...(spouse?.rels.children ?? []),
        ]),
      ].filter((id) => {
        const child = byId.get(id);
        if (!child) return false;
        const parents = child.rels.parents ?? [];
        return parents.includes(person.id) && parents.includes(spouseId);
      });
      out.push({ spouses: [person.id, spouseId], children: kids });
    }
  }
  return out;
}

function childrenKey(ids: string[]): string {
  return [...ids].sort().join("|");
}

function fieldsChanged(person: Individual, datum: Datum): boolean {
  const given = str(datum.data["first name"]);
  const surname = str(datum.data["last name"]);
  const birth = str(datum.data.birthday) || null;
  const death = str(datum.data.death) || null;
  const place = str(datum.data.birthPlace) || str(datum.data["birth place"]) || null;
  const sex = toSex(datum.data.gender);
  return (
    (person.givenName ?? "") !== given ||
    (person.surname ?? "") !== surname ||
    (person.birthDate ?? null) !== birth ||
    (person.deathDate ?? null) !== death ||
    (person.birthPlace ?? null) !== place ||
    (person.sex ?? "M") !== sex
  );
}

/**
 * Write family-chart export back to Shejera, then caller should refresh.
 * Returns a map from chart ids (including temp ids) to server ids.
 */
export async function persistFamilyChart(
  exported: Datum[],
  previousPeople: Individual[],
  previousFamilies: Family[],
): Promise<Map<string, string>> {
  const data = (formatData(exported) as ChartDatum[]).filter(isPersistable);
  if (data.length === 0 && previousPeople.length > 0) {
    throw new Error("Ağaç verisi boş geldi; kayıt iptal edildi.");
  }
  const idMap = new Map<string, string>();
  const prevById = new Map(previousPeople.map((p) => [p.id, p]));

  for (const datum of data) {
    const givenName = str(datum.data["first name"]);
    const surname = str(datum.data["last name"]);
    const birthDate = str(datum.data.birthday) || undefined;
    const deathDate = str(datum.data.death) || undefined;
    const birthPlace = str(datum.data.birthPlace) || str(datum.data["birth place"]);
    const sex = toSex(datum.data.gender);
    const isLiving = !deathDate;

    if (isServerId(datum.id) && prevById.has(datum.id)) {
      idMap.set(datum.id, datum.id);
      const prev = prevById.get(datum.id)!;
      if (fieldsChanged(prev, datum)) {
        await api.updateIndividual(datum.id, {
          givenName,
          surname,
          sex,
          isLiving,
          birthDate: birthDate ?? "",
          deathDate: deathDate ?? "",
          birthPlace,
        });
      }
      continue;
    }

    const created = await api.createIndividual({
      givenName: givenName || "—",
      surname,
      sex,
      isLiving,
      birthDate,
      deathDate,
      birthPlace: birthPlace || undefined,
    });
    idMap.set(datum.id, created.id);
  }

  function mapped(id: string): string | undefined {
    return idMap.get(id);
  }

  const remapped: DesiredFamily[] = familiesFromChart(data).map((fam) => ({
    spouses: fam.spouses.map((id) => mapped(id)).filter((id): id is string => !!id),
    children: fam.children
      .map((id) => mapped(id))
      .filter((id): id is string => !!id),
  }));

  const existingByKey = new Map(
    previousFamilies.map((f) => [
      spouseKey(f.spouses.map((s) => s.individualId)),
      f,
    ]),
  );
  const matched = new Set<string>();
  const toDelete: Family[] = [];
  const toCreate: DesiredFamily[] = [];

  for (const fam of remapped) {
    if (fam.spouses.length === 0) continue;
    const key = spouseKey(fam.spouses);
    const existing = existingByKey.get(key);
    if (!existing) {
      toCreate.push(fam);
      continue;
    }
    matched.add(existing.id);
    const existingKids = childrenKey(
      existing.children.map((c) => c.individualId),
    );
    if (existingKids !== childrenKey(fam.children)) {
      toDelete.push(existing);
      toCreate.push(fam);
    }
  }
  for (const fam of previousFamilies) {
    if (!matched.has(fam.id) && !toDelete.some((f) => f.id === fam.id)) {
      toDelete.push(fam);
    }
  }

  for (const fam of toDelete) {
    await api.deleteFamily(fam.id);
  }

  const genderOf = (id: string): Sex => {
    const d = data.find((p) => mapped(p.id) === id);
    return toSex(d?.data.gender);
  };

  for (const fam of toCreate) {
    const created = await api.createFamily({
      spouses: fam.spouses.map((id) => ({
        individualId: id,
        role: sexToSpouseRole(genderOf(id)),
      })),
    });
    for (const childId of fam.children) {
      await api.addFamilyChild(created.id, { individualId: childId });
    }
  }

  const remainingIds = new Set(idMap.values());
  for (const person of previousPeople) {
    if (remainingIds.has(person.id)) continue;
    try {
      await api.deleteIndividual(person.id);
    } catch {
      // Keep people the API refuses to delete (e.g. still have children).
    }
  }

  return idMap;
}
