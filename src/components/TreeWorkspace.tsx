import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Datum } from "family-chart";
import { api, setActiveTreeId } from "../api/client";
import type { Family, Individual } from "../api/types";
import { FamilyTree } from "../tree/FamilyTree";
import { persistFamilyChart } from "../tree/persistFamilyChart";
import {
  CreatePersonForm,
  type PersonFormData,
} from "./CreatePersonForm";

async function loadData(treeId: string): Promise<{
  individuals: Individual[];
  families: Family[];
}> {
  setActiveTreeId(treeId);
  const [individuals, families] = await Promise.all([
    api.listIndividuals(),
    api.listFamilies(),
  ]);
  return { individuals, families };
}

export type TreeWorkspaceMode = "full" | "contribution";

interface TreeWorkspaceProps {
  /** Bumps reload when the active tree header changes. */
  treeId: string;
  canWrite: boolean;
  /** @deprecated Ignored — both main and contrib use full editing when canWrite. */
  mode?: TreeWorkspaceMode;
  toolbar?: ReactNode;
  emptyTitle?: string;
  emptyHint?: string;
}

export function TreeWorkspace({
  treeId,
  canWrite,
  toolbar,
  emptyTitle = "Soy ağacını başlat",
  emptyHint = "İlk kişiyi ekle.",
}: TreeWorkspaceProps) {
  const [individuals, setIndividuals] = useState<Individual[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const peopleRef = useRef(individuals);
  const familiesRef = useRef(families);
  peopleRef.current = individuals;
  familiesRef.current = families;

  useLayoutEffect(() => {
    setActiveTreeId(treeId);
  }, [treeId]);

  const refresh = useCallback(async () => {
    setActiveTreeId(treeId);
    const data = await loadData(treeId);
    setIndividuals(data.individuals);
    setFamilies(data.families);
    return data;
  }, [treeId]);

  useLayoutEffect(() => {
    setLoading(true);
    setError(null);
    setActiveTreeId(treeId);
    refresh()
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Yükleme başarısız"),
      )
      .finally(() => setLoading(false));
  }, [treeId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleCreateFirstPerson(data: PersonFormData) {
    if (!canWrite) return;
    setActiveTreeId(treeId);
    await api.createIndividual(data);
    await refresh();
  }

  async function handleCommitChanges(exported: Datum[]) {
    setActiveTreeId(treeId);
    const idMap = await persistFamilyChart(
      exported,
      peopleRef.current,
      familiesRef.current,
    );
    await refresh();
    return idMap;
  }

  if (loading) {
    return (
      <div className="tree-workspace tree-workspace--centered">
        <p>Yükleniyor…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="tree-workspace tree-workspace--centered">
        <p className="error-banner">{error}</p>
      </div>
    );
  }

  return (
    <div className="tree-workspace">
      {toolbar}
      {individuals.length === 0 ? (
        <div className="empty-state">
          <h2>{emptyTitle}</h2>
          {canWrite ? (
            <>
              <p>{emptyHint}</p>
              <CreatePersonForm
                title="İlk kişi"
                submitLabel="Ekle"
                onSubmit={handleCreateFirstPerson}
              />
            </>
          ) : (
            <p className="muted">Bu ağaç boş veya salt okunur.</p>
          )}
        </div>
      ) : (
        <div className="workspace">
          <div className="workspace__tree">
            <FamilyTree
              key={treeId}
              individuals={individuals}
              families={families}
              canWrite={canWrite}
              onCommitChanges={canWrite ? handleCommitChanges : undefined}
              onCommitError={(message) => {
                window.alert(message);
                void refresh();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
