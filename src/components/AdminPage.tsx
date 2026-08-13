import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import type {
  InviteRequestResponse,
  InviteResponse,
  MeResponse,
  UserRole,
} from "../api/types";
import { AppShell, type AppShellSection } from "./AppShell";

export type AdminSection = "list" | "invite";

interface AdminPageProps {
  me: MeResponse;
  section: AdminSection;
}

function shellSection(section: AdminSection): AppShellSection {
  return section === "invite" ? "admin-invite" : "admin-list";
}

function inviteLink(inv: InviteResponse): string | null {
  if (inv.inviteUrl) return inv.inviteUrl;
  if (inv.invitePath) {
    const origin =
      (import.meta.env.VITE_INVITE_ORIGIN as string | undefined)?.replace(
        /\/$/,
        "",
      ) || window.location.origin;
    return `${origin}${inv.invitePath}`;
  }
  return null;
}

function acceptedLabel(status: string): string {
  if (status === "redeemed") return "Evet";
  if (status === "pending") return "Hayır";
  if (status === "revoked") return "İptal";
  return status;
}

function contributionLabel(status: string | null | undefined): string {
  if (!status) return "Hayır";
  if (status === "submitted" || status === "merged") return "Evet";
  if (status === "draft") return "Taslak";
  return status;
}

function requestStatusLabel(status: string): string {
  if (status === "pending") return "Bekliyor";
  if (status === "approved") return "Onaylandı";
  if (status === "rejected") return "Reddedildi";
  return status;
}

function formatWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString("tr-TR");
  } catch {
    return iso;
  }
}

export function AdminPage({ me, section }: AdminPageProps) {
  const [invites, setInvites] = useState<InviteResponse[]>([]);
  const [requests, setRequests] = useState<InviteRequestResponse[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<UserRole>("contributor");
  const [lastCreated, setLastCreated] = useState<InviteResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const refreshInvites = useCallback(async () => {
    setInvites(await api.listInvites());
  }, []);

  const refreshAll = useCallback(async () => {
    const [nextInvites, nextRequests] = await Promise.all([
      api.listInvites(),
      api.listInviteRequests(),
    ]);
    setInvites(nextInvites);
    setRequests(nextRequests);
  }, []);

  useEffect(() => {
    if (!me.canManageInvites) return;
    if (section === "invite") {
      void refreshInvites().catch((err) =>
        setError(err instanceof Error ? err.message : "Yükleme başarısız"),
      );
      return;
    }
    void refreshAll().catch((err) =>
      setError(err instanceof Error ? err.message : "Yükleme başarısız"),
    );
  }, [me.canManageInvites, refreshAll, refreshInvites, section]);

  const selected = useMemo(
    () => invites.find((i) => i.id === selectedId) ?? null,
    [invites, selectedId],
  );

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === "pending"),
    [requests],
  );

  async function create() {
    setBusy(true);
    setError(null);
    setInfo(null);
    setCopied(false);
    try {
      const created = await api.createInvite({
        email,
        displayName,
        role,
        expiresInDays: 30,
      });
      setLastCreated(created);
      const link = inviteLink(created);
      if (link) {
        try {
          sessionStorage.setItem(`shejera-invite-link:${created.id}`, link);
        } catch {
          /* ignore quota / private mode */
        }
      }
      setEmail("");
      setDisplayName("");
      await refreshInvites();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Oluşturma başarısız");
    } finally {
      setBusy(false);
    }
  }

  function storedLinkFor(inviteId: string): string | null {
    try {
      return sessionStorage.getItem(`shejera-invite-link:${inviteId}`);
    } catch {
      return null;
    }
  }

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setError("Kopyalama başarısız");
    }
  }

  async function approveRequest(id: string) {
    setActionId(id);
    setError(null);
    setInfo(null);
    setCopied(false);
    try {
      const result = await api.approveInviteRequest(id);
      setLastCreated(result.invite);
      const link = inviteLink(result.invite);
      if (link) {
        try {
          sessionStorage.setItem(
            `shejera-invite-link:${result.invite.id}`,
            link,
          );
        } catch {
          /* ignore */
        }
      }
      setInfo(
        result.emailSent
          ? `Onaylandı; katkı bağlantısı ${result.request.email} adresine e-posta ile gönderildi.`
          : `Onaylandı; e-posta gönderilemedi (SMTP yok veya hata). Bağlantıyı kopyalayıp elle gönder.`,
      );
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Onay başarısız");
    } finally {
      setActionId(null);
    }
  }

  async function rejectRequest(id: string) {
    setActionId(id);
    setError(null);
    setInfo(null);
    try {
      await api.rejectInviteRequest(id);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Red başarısız");
    } finally {
      setActionId(null);
    }
  }

  if (!me.canManageInvites) {
    return (
      <div className="app app--centered">
        <h1>Yönetici</h1>
        <p className="error-banner">Erişim yok.</p>
        <a className="btn btn--ghost" href="/">
          Geri
        </a>
      </div>
    );
  }

  return (
    <AppShell me={me} section={shellSection(section)} defaultNavOpen>
      <div className="admin__main admin__main--shell">
        {error && <p className="error-banner">{error}</p>}
        {info && <p className="admin__info">{info}</p>}

        {section === "invite" && (
          <div className="admin__panel">
            <h2>Yeni davet</h2>
            <p className="muted">
              Bağlantı <code>/contrib/…</code> adresine gider (Authelia yok).
            </p>
            <div className="form-grid">
              <label>
                Ad
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  autoComplete="name"
                />
              </label>
              <label>
                E-posta
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </label>
              <label>
                Rol
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                >
                  <option value="contributor">Katkıda bulunan</option>
                  <option value="admin">Yönetici</option>
                </select>
              </label>
              <button
                type="button"
                className="btn btn--primary"
                disabled={busy || !email.trim() || !displayName.trim()}
                onClick={() => void create()}
              >
                {busy ? "…" : "Davet oluştur"}
              </button>
            </div>
            {lastCreated && inviteLink(lastCreated) && (
              <div className="invite-link-box">
                <p>
                  <strong>Davet oluşturuldu.</strong> Bağlantıyı şimdi kopyala
                  (yeniden gösterilmez).
                </p>
                <p className="invite-link">
                  <code>{inviteLink(lastCreated)}</code>
                </p>
                <div className="form-actions">
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => {
                      const link = inviteLink(lastCreated);
                      if (link) void copyText(link);
                    }}
                  >
                    {copied ? "Kopyalandı" : "Bağlantıyı kopyala"}
                  </button>
                  <a className="btn btn--ghost" href="/admin/list">
                    Listeye dön
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {section === "list" && !selected && (
          <>
            <div className="admin__panel">
              <h2>
                Davet talepleri
                {pendingRequests.length > 0
                  ? ` (${pendingRequests.length})`
                  : ""}
              </h2>
              <p className="muted">
                <code>/contrib</code> talepleri. Onaylayınca davet oluşur ve onay
                e-postası (katkı bağlantısı) gider. „Davet et“ ile oluşturulan
                davetler e-posta göndermez — sadece bağlantı kopyalanır.
              </p>
              <div className="admin__table-wrap">
                <table className="admin__table">
                  <thead>
                    <tr>
                      <th>Ad</th>
                      <th>E-posta</th>
                      <th>Tarih</th>
                      <th>Durum</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {requests.length === 0 && (
                      <tr>
                        <td colSpan={5} className="muted">
                          Henüz talep yok.
                        </td>
                      </tr>
                    )}
                    {requests.map((req) => (
                      <tr key={req.id}>
                        <td>{req.displayName}</td>
                        <td>{req.email}</td>
                        <td>{formatWhen(req.createdAt)}</td>
                        <td>{requestStatusLabel(req.status)}</td>
                        <td>
                          {req.status === "pending" ? (
                            <div className="admin__row-actions">
                              <button
                                type="button"
                                className="btn btn--primary"
                                disabled={actionId === req.id}
                                onClick={() => void approveRequest(req.id)}
                              >
                                {actionId === req.id ? "…" : "Onayla"}
                              </button>
                              <button
                                type="button"
                                className="btn btn--ghost"
                                disabled={actionId === req.id}
                                onClick={() => void rejectRequest(req.id)}
                              >
                                Reddet
                              </button>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {lastCreated && inviteLink(lastCreated) && (
                <div className="invite-link-box">
                  <p>
                    <strong>Son oluşturulan davet bağlantısı</strong> (yalnızca
                    bir kez gösterilir):
                  </p>
                  <p className="invite-link">
                    <code>{inviteLink(lastCreated)}</code>
                  </p>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => {
                      const link = inviteLink(lastCreated);
                      if (link) void copyText(link);
                    }}
                  >
                    {copied ? "Kopyalandı" : "Bağlantıyı kopyala"}
                  </button>
                </div>
              )}
            </div>

            <div className="admin__panel">
              <h2>Davet edilen kişiler</h2>
              <div className="admin__table-wrap">
                <table className="admin__table">
                  <thead>
                    <tr>
                      <th>Ad</th>
                      <th>Kod</th>
                      <th>Kabul etti</th>
                      <th>Katkı gönderildi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invites.length === 0 && (
                      <tr>
                        <td colSpan={4} className="muted">
                          Henüz davet yok.{" "}
                          <a href="/admin/invite">Şimdi davet et</a>
                        </td>
                      </tr>
                    )}
                    {invites.map((inv) => (
                      <tr
                        key={inv.id}
                        className="admin__table-row"
                        onClick={() => setSelectedId(inv.id)}
                      >
                        <td>{inv.displayName}</td>
                        <td>
                          <code>{inv.code ?? inv.id.slice(0, 8)}</code>
                        </td>
                        <td>{acceptedLabel(inv.status)}</td>
                        <td>{contributionLabel(inv.contributionTreeStatus)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {section === "list" && selected && (
          <div className="admin__panel">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setSelectedId(null)}
            >
              ← Listeye dön
            </button>
            <h2>{selected.displayName}</h2>
            <dl className="admin__dl">
              <div>
                <dt>E-posta</dt>
                <dd>{selected.email}</dd>
              </div>
              <div>
                <dt>Kod</dt>
                <dd>
                  <code>{selected.code ?? selected.id.slice(0, 8)}</code>
                </dd>
              </div>
              <div>
                <dt>Rol</dt>
                <dd>
                  {selected.role === "admin" ? "Yönetici" : "Katkıda bulunan"}
                </dd>
              </div>
              <div>
                <dt>Kabul etti</dt>
                <dd>{acceptedLabel(selected.status)}</dd>
              </div>
              <div>
                <dt>Katkı gönderildi</dt>
                <dd>{contributionLabel(selected.contributionTreeStatus)}</dd>
              </div>
            </dl>

            {(lastCreated?.id === selected.id
              ? inviteLink(lastCreated)
              : storedLinkFor(selected.id)) && (
              <div className="invite-link-box">
                <p className="invite-link">
                  Bağlantı:{" "}
                  <code>
                    {lastCreated?.id === selected.id
                      ? inviteLink(lastCreated)
                      : storedLinkFor(selected.id)}
                  </code>
                </p>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => {
                    const link =
                      (lastCreated?.id === selected.id
                        ? inviteLink(lastCreated)
                        : null) ?? storedLinkFor(selected.id);
                    if (link) void copyText(link);
                  }}
                >
                  {copied ? "Kopyalandı" : "Bağlantıyı kopyala"}
                </button>
              </div>
            )}

            {selected.status === "pending" &&
              !storedLinkFor(selected.id) &&
              lastCreated?.id !== selected.id && (
                <p className="muted">
                  Ham bağlantı yalnızca oluşturma anında gösterilir. Gerekirse
                  yeni davet oluştur.
                </p>
              )}

            {selected.status === "pending" && (
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() =>
                  void api
                    .revokeInvite(selected.id)
                    .then(refreshInvites)
                    .then(() => setSelectedId(null))
                }
              >
                Daveti iptal et
              </button>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
