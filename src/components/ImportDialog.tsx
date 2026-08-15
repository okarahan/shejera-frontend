import { useRef, useState } from "react";
import { api } from "../api/client";
import type { ImportUploadResponse } from "../api/types";
import {
  DisclaimerStep,
  EdevletOpenStep,
  ExportDemoStep,
} from "./EdevletGuide";

type Phase =
  | "disclaimer"
  | "edevlet"
  | "exportDemo"
  | "pick"
  | "uploaded"
  | "processing"
  | "done"
  | "error";

type StepStatus = "pending" | "current" | "done";

const GUIDE_STEPS = ["Bilgi", "e-Devlet", "İndir"] as const;
const UPLOAD_STEPS = ["Dosya seç", "Yükle", "İşleme başla"] as const;
const STEPS = [...GUIDE_STEPS, ...UPLOAD_STEPS] as const;

interface ImportDialogProps {
  onClose: () => void;
  /** Called after OCR is committed into a contribution tree in the DB. */
  onCommitted: (treeId: string) => void | Promise<void>;
}

function isGuidePhase(phase: Phase): boolean {
  return (
    phase === "disclaimer" || phase === "edevlet" || phase === "exportDemo"
  );
}

function stepStatuses(
  phase: Phase,
  hasFile: boolean,
  uploading: boolean,
): StepStatus[] {
  const done3: StepStatus[] = ["done", "done", "done"];
  switch (phase) {
    case "disclaimer":
      return ["current", "pending", "pending", "pending", "pending", "pending"];
    case "edevlet":
      return ["done", "current", "pending", "pending", "pending", "pending"];
    case "exportDemo":
      return ["done", "done", "current", "pending", "pending", "pending"];
    case "pick":
      if (uploading || hasFile) {
        return [...done3, "done", "current", "pending"];
      }
      return [...done3, "current", "pending", "pending"];
    case "uploaded":
    case "processing":
    case "error":
      return [...done3, "done", "done", "current"];
    case "done":
      return ["done", "done", "done", "done", "done", "done"];
  }
}

function groupState(statuses: StepStatus[]): {
  indir: "pending" | "current" | "done";
  yukle: "pending" | "current" | "done";
} {
  const indir = statuses.slice(0, 3);
  const yukle = statuses.slice(3, 6);
  const summarize = (slice: StepStatus[]) => {
    if (slice.every((s) => s === "done")) return "done" as const;
    if (slice.some((s) => s === "current" || s === "done")) {
      return "current" as const;
    }
    return "pending" as const;
  };
  return { indir: summarize(indir), yukle: summarize(yukle) };
}

function StepperGroup({
  title,
  labels,
  statuses,
  startIndex,
  state,
}: {
  title: string;
  labels: readonly string[];
  statuses: StepStatus[];
  startIndex: number;
  state: "pending" | "current" | "done";
}) {
  return (
    <div
      className={`import-stepper__group import-stepper__group--${state}`}
      aria-label={title}
    >
      <div className="import-stepper__group-head">
        <span className="import-stepper__group-title">{title}</span>
        <span className="import-stepper__group-line" aria-hidden />
      </div>
      <ol className="import-stepper__steps">
        {labels.map((label, offset) => {
          const index = startIndex + offset;
          const status = statuses[index];
          const lineFilled = status === "done";
          const isLast = offset === labels.length - 1;

          return (
            <li
              key={label}
              className={`import-stepper__step import-stepper__step--${status}`}
            >
              <div className="import-stepper__row">
                <span className="import-stepper__dot" aria-hidden>
                  {status === "done" ? "✓" : index + 1}
                </span>
                {!isLast && (
                  <span
                    className={`import-stepper__line${lineFilled ? " import-stepper__line--done" : ""}`}
                    aria-hidden
                  />
                )}
              </div>
              <span className="import-stepper__label">{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function ImportStepper({ statuses }: { statuses: StepStatus[] }) {
  const groups = groupState(statuses);

  return (
    <div className="import-stepper" aria-label="Import adımları">
      <StepperGroup
        title="İndir"
        labels={GUIDE_STEPS}
        statuses={statuses}
        startIndex={0}
        state={groups.indir}
      />
      <StepperGroup
        title="Yükle"
        labels={UPLOAD_STEPS}
        statuses={statuses}
        startIndex={3}
        state={groups.yukle}
      />
    </div>
  );
}

export function ImportDialog({ onClose, onCommitted }: ImportDialogProps) {
  const [phase, setPhase] = useState<Phase>("disclaimer");
  const [file, setFile] = useState<File | null>(null);
  const [upload, setUpload] = useState<ImportUploadResponse | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [committing, setCommitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const busy = uploading || phase === "processing" || committing;
  const statuses = stepStatuses(phase, Boolean(file), uploading);
  const guideOpen = isGuidePhase(phase);

  async function handleUpload() {
    if (!file || uploading) return;
    setUploading(true);
    setError(null);
    try {
      const result = await api.uploadImportImage(file);
      setUpload(result);
      setPhase("uploaded");
    } catch (err) {
      setUpload(null);
      setPhase("pick");
      setError(err instanceof Error ? err.message : "Yükleme başarısız");
    } finally {
      setUploading(false);
    }
  }

  async function handleStartProcessing() {
    if (phase !== "uploaded") return;
    setPhase("processing");
    setError(null);
    setProgress(5);
    setSummary(null);

    let tickId = 0;
    tickId = window.setInterval(() => {
      setProgress((value) => {
        if (value >= 92) return value;
        return value + Math.max(1, Math.round((92 - value) * 0.04));
      });
    }, 400);

    try {
      const result = await api.scanImport();
      window.clearInterval(tickId);
      setProgress(100);
      setSummary(
        `${result.personCount} kişi, ${result.familyCount} aile (${result.recognizer})`,
      );
      setPhase("done");
    } catch (err) {
      window.clearInterval(tickId);
      setProgress(0);
      const message = err instanceof Error ? err.message : "İşleme başarısız";
      setError(
        message.includes("aborted") || message.includes("Timeout")
          ? "İşleme zaman aşımına uğradı. Backend çalışıyor mu?"
          : message || "İşleme başarısız (sunucu hatası).",
      );
      setPhase("error");
    }
  }

  async function handleCommitAndOpen() {
    if (phase !== "done" || committing) return;
    setCommitting(true);
    setError(null);
    try {
      const result = await api.commitImport();
      await onCommitted(result.treeId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kaydetme başarısız");
      setPhase("error");
    } finally {
      setCommitting(false);
    }
  }

  function handleFileChange(next: File | null) {
    setFile(next);
    setUpload(null);
    setError(null);
    setSummary(null);
    setProgress(0);
    setPhase("pick");
    if (!next && fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function goToImport() {
    setPhase("pick");
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={busy ? undefined : onClose}
    >
      <div
        className={`modal modal--import${guideOpen ? " modal--import-guide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal__header">
          <h2 id="import-dialog-title" className="modal__title">
            Soy ağacı importu
          </h2>
          <button
            type="button"
            className="btn btn--ghost modal__close"
            onClick={onClose}
            aria-label="Kapat"
            disabled={busy}
          >
            ×
          </button>
        </div>

        <ImportStepper statuses={statuses} />

        <div className="import-dialog__body">
          {phase === "disclaimer" && <DisclaimerStep />}
          {phase === "edevlet" && <EdevletOpenStep />}
          {phase === "exportDemo" && <ExportDemoStep />}

          {(phase === "pick" || phase === "uploaded") && (
            <>
              {error && phase === "pick" && (
                <p className="person-form__error">{error}</p>
              )}

              <input
                ref={fileInputRef}
                type="file"
                className="sr-only"
                accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />

              <div className="file-picker">
                <button
                  type="button"
                  className="btn btn--file-select"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={busy || phase === "uploaded"}
                >
                  Dosya seç
                </button>
                <span className="file-picker__name">
                  {file?.name ?? "Dosya seçilmedi"}
                </span>
              </div>

              {phase === "uploaded" && upload && (
                <p className="import-dialog__uploaded" role="status">
                  <span className="import-dialog__check" aria-hidden>
                    ✓
                  </span>
                  <span>
                    <strong>Yüklendi</strong>
                    {upload.originalFileName
                      ? ` — ${upload.originalFileName}`
                      : ""}
                  </span>
                </p>
              )}
            </>
          )}

          {(phase === "processing" || phase === "done" || phase === "error") && (
            <>
              {phase === "error" ? (
                <p className="person-form__error">{error}</p>
              ) : phase === "done" ? (
                <p className="import-dialog__uploaded" role="status">
                  <span className="import-dialog__check" aria-hidden>
                    ✓
                  </span>
                  <span>
                    <strong>İşleme tamamlandı</strong>
                    {summary ? ` — ${summary}` : ""}
                  </span>
                </p>
              ) : (
                <p className="muted">
                  Görsel analiz ediliyor… Bu birkaç dakika sürebilir.
                </p>
              )}

              <div
                className={`progress${phase === "done" ? " progress--success" : ""}${phase === "error" ? " progress--error" : ""}`}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                aria-label="İşleme durumu"
              >
                <div
                  className="progress__bar"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="progress__label">
                {phase === "error"
                  ? "Başarısız"
                  : phase === "done"
                    ? "100% — başarılı"
                    : `${progress}%`}
              </p>
            </>
          )}
        </div>

        <div className="person-form__actions import-dialog__actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onClose}
            disabled={busy}
          >
            İptal
          </button>

          {phase === "disclaimer" && (
            <>
              <button
                type="button"
                className="btn btn--danger"
                onClick={goToImport}
              >
                Atla
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setPhase("edevlet")}
              >
                Devam
              </button>
            </>
          )}

          {phase === "edevlet" && (
            <>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setPhase("disclaimer")}
              >
                Geri
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setPhase("exportDemo")}
              >
                Devam
              </button>
            </>
          )}

          {phase === "exportDemo" && (
            <>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setPhase("edevlet")}
              >
                Geri
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={goToImport}
              >
                Dosya seç
              </button>
            </>
          )}

          {phase === "pick" && (
            <>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setPhase("disclaimer")}
                disabled={uploading}
              >
                Başa dön
              </button>
              <button
                type="button"
                className="btn btn--upload"
                onClick={() => void handleUpload()}
                disabled={!file || uploading}
              >
                {uploading ? "…" : "Yükle"}
              </button>
            </>
          )}

          {phase === "uploaded" && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => void handleStartProcessing()}
            >
              İşleme başla
            </button>
          )}

          {(phase === "done" || phase === "error") && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => void handleCommitAndOpen()}
              disabled={phase !== "done" || committing}
            >
              {committing ? "Kaydediliyor…" : "Ağacı aç"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
