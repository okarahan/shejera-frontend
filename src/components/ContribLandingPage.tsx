import { useState } from "react";
import { api } from "../api/client";

/**
 * Public /contrib landing when there is no session:
 * explain invite requirement + allow requesting an invite by email.
 */
export function ContribLandingPage({ authError }: { authError?: string | null }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.requestInvite({
        email: email.trim(),
        displayName: displayName.trim() || undefined,
      });
      setDoneMessage(res.message);
      setOpen(false);
      setEmail("");
      setDisplayName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Talep gönderilemedi");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app app--centered contrib-landing">
      <h1>Shejera</h1>
      <p className="muted contrib-landing__lead">
        Soy ağacına katkı için kişisel bir davet bağlantısı gerekir.
      </p>
      {authError && <p className="error-banner">{authError}</p>}

      {doneMessage ? (
        <div className="contrib-landing__success">
          <p>
            <strong>Davetiye isteği gönderildi.</strong>
          </p>
          <p className="muted">{doneMessage}</p>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setDoneMessage(null)}
          >
            Tamam
          </button>
        </div>
      ) : open ? (
        <form
          className="contrib-landing__form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label>
            Ad (isteğe bağlı)
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              autoComplete="name"
              disabled={busy}
            />
          </label>
          <label>
            E-posta <span className="contrib-landing__required">*</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              disabled={busy}
              placeholder="ornek@eposta.com"
            />
          </label>
          <p className="muted contrib-landing__hint">
            Önce onay e-postası gelir; yönetici onayından sonra katkı bağlantısı.
          </p>
          {error && <p className="error-banner">{error}</p>}
          <div className="form-actions">
            <button
              type="submit"
              className="btn btn--primary"
              disabled={busy || !email.trim()}
            >
              {busy ? "Gönderiliyor…" : "Talep gönder"}
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
            >
              Vazgeç
            </button>
          </div>
        </form>
      ) : (
        <div className="contrib-landing__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setOpen(true)}
          >
            Davetiye iste
          </button>
          <p className="muted contrib-landing__hint">
            Zaten davetin varsa e-postandaki bağlantıyı aç.
          </p>
        </div>
      )}
    </div>
  );
}
