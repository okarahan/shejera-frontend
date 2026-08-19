import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import type { RecognizedTree } from "../api/types";
import { FamilyTree } from "../tree/FamilyTree";
import {
  recognizedFamiliesToFamilies,
  recognizedPeopleToIndividuals,
} from "../tree/recognizedToGraph";
import { ConfirmDialog } from "./ConfirmDialog";

interface ImportPreviewPageProps {
  onBack: () => void;
  onOpenImport: () => void;
  onCommitted: (treeId: string) => void | Promise<void>;
}

export function ImportPreviewPage({
  onBack,
  onOpenImport,
  onCommitted,
}: ImportPreviewPageProps) {
  const [tree, setTree] = useState<RecognizedTree | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [committing, setCommitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .getImportPreview()
      .then(setTree)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Önizleme yüklenemedi"),
      )
      .finally(() => setLoading(false));
  }, []);

  const individuals = useMemo(
    () => (tree ? recognizedPeopleToIndividuals(tree.people) : []),
    [tree],
  );
  const families = useMemo(() => {
    if (!tree) return [];
    const peopleById = new Map(tree.people.map((p) => [p.tempId, p]));
    return recognizedFamiliesToFamilies(tree.families, peopleById);
  }, [tree]);

  async function handleCommit() {
    if (saved || committing) return;
    setCommitting(true);
    setError(null);
    try {
      const result = await api.commitImport();
      setSaved(true);
      setConfirmOpen(false);
      await onCommitted(result.treeId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kaydetme başarısız");
    } finally {
      setCommitting(false);
    }
  }

  return (
    <div className="import-preview">
      <div className="import-preview__header">
        <div className="import-preview__toolbar">
          <button type="button" className="btn btn--ghost" onClick={onBack}>
            ← Ağaca dön
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            disabled={saved}
            onClick={onOpenImport}
          >
            Tekrar içe aktar
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={saved || committing || !tree || tree.people.length === 0}
            onClick={() => setConfirmOpen(true)}
          >
            {committing ? "Kaydediliyor…" : saved ? "Kaydedildi" : "Kaydet"}
          </button>
        </div>
        <h1 className="import-preview__title">İçe aktarma önizlemesi</h1>
        <p className="muted import-preview__subtitle">
          {saved
            ? "Katkı ağacı kaydedildi. Düzenleme ekranına geçiliyor…"
            : "Kayıt kalıcı bir katkı ağacı taslağı oluşturur (ana ağaç değil). Bir kez kaydedilir."}
          {!saved && tree
            ? ` ${tree.people.length} kişi, ${tree.families.length} aile tanındı.`
            : ""}
        </p>
      </div>

      {loading && <p className="import-preview__status">Yükleniyor…</p>}
      {error && <p className="person-form__error">{error}</p>}

      {!loading && !error && individuals.length === 0 && (
        <p className="muted import-preview__status">
          Önizlenecek kişi bulunamadı.
        </p>
      )}

      {individuals.length > 0 && (
        <div className="import-preview__tree-wrap">
          <div className="import-preview__tree">
            <FamilyTree
              individuals={individuals}
              families={families}
              canWrite={false}
              initialMainId="root"
            />
          </div>
        </div>
      )}

      {confirmOpen && (
        <ConfirmDialog
          title="Katkı ağacını kaydet"
          confirmLabel="Evet, kaydet"
          cancelLabel="Vazgeç"
          busy={committing}
          onCancel={() => {
            if (!committing) setConfirmOpen(false);
          }}
          onConfirm={() => void handleCommit()}
        >
          <p>
            Tanınan kişiler ve aileler kalıcı bir katkı ağacı olarak
            kaydedilecek. Devam edilsin mi?
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
