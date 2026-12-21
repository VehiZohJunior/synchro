import { useEffect, useState } from "react";
import { getInvitation, activateAccount } from "../../lib/auth";
import { TOKENS, inputStyle, primaryBtn } from "../../styles/tokens";
import { SectionHeader, ErrorNote } from "../../components/Shared";

// Page d'atterrissage du lien d'invitation (ou de réinitialisation du mot
// de passe) envoyé par le consultant : /activer?token=…
export function ActivateAccount() {
  const [checking, setChecking] = useState(true);
  const [client, setClient] = useState(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const token = new URLSearchParams(window.location.search).get("token") || "";
  const isReset = client?.kind === "reset";

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!token) throw new Error("Lien invalide ou expiré. Demandez à votre consultant SYNCHRO de vous envoyer un nouveau lien.");
        const info = await getInvitation(token);
        if (alive) setClient(info);
      } catch (err) {
        if (alive) setError(err.message);
      } finally {
        if (alive) setChecking(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirm) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    if (!isReset && !consent) {
      setError("Le consentement est requis pour activer votre compte.");
      return;
    }
    setBusy(true);
    try {
      await activateAccount({ token, password, consent: isReset ? undefined : consent });
      setDone(true);
      window.history.replaceState({}, "", "/espace");
      window.setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return <div style={{ padding: 40, color: "rgba(246,244,239,0.62)" }}>Vérification du lien…</div>;
  }

  return (
    <div style={{ minHeight: 620, background: TOKENS.ink, borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ maxWidth: 420, width: "100%" }}>
        <SectionHeader
          eyebrow="Activation du compte"
          title={client ? `${isReset ? "Bonjour" : "Bienvenue"}, ${client.nom.split(" ")[0]}` : "Définir votre mot de passe"}
          subtitle="Choisissez votre mot de passe pour accéder à votre espace SYNCHRO."
          accent={TOKENS.sage}
        />
        <ErrorNote text={error} />
        {!client ? null : done ? (
          <div style={{ color: TOKENS.sageText, fontSize: 14 }}>Compte activé ! Redirection…</div>
        ) : (
          <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Nouveau mot de passe (8 caractères min.)" style={inputStyle} required minLength={8} />
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirmez le mot de passe" style={inputStyle} required minLength={8} />
            {!isReset && (
            <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 12.5, color: "rgba(246,244,239,0.6)", lineHeight: 1.5, marginTop: 6 }}>
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: 2 }} />
              J'accepte d'être contacté(e) par mon consultant SYNCHRO par SMS, appel ou WhatsApp pour des relances liées à mon
              accompagnement (conformément au RGPD, vous pouvez retirer ce consentement à tout moment).
            </label>
            )}
            <button type="submit" disabled={busy} style={{ ...primaryBtn(TOKENS.sage), opacity: busy ? 0.6 : 1, marginTop: 8 }}>
              {busy ? "…" : "Activer mon compte"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
