import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { fetchOwnClient, updateOwnClient } from "../../lib/api";
import { TOKENS, inputStyle, primaryBtn } from "../../styles/tokens";
import { SectionHeader, ErrorNote } from "../../components/Shared";

// Page atterrissage du lien d'invitation (et de réinitialisation de
// mot de passe) : Supabase établit automatiquement une session à
// partir du token présent dans l'URL (detectSessionInUrl).
export function ActivateAccount() {
  const [checking, setChecking] = useState(true);
  const [client, setClient] = useState(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!alive) return;
      if (!data.session) {
        setError("Lien invalide ou expiré. Demandez à votre coach de vous renvoyer une invitation.");
        setChecking(false);
        return;
      }
      const row = await fetchOwnClient(data.session.user.id).catch(() => null);
      if (!alive) return;
      setClient(row);
      setChecking(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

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
    if (!consent) {
      setError("Le consentement est requis pour activer votre compte.");
      return;
    }
    setBusy(true);
    try {
      const { error: pwError } = await supabase.auth.updateUser({ password });
      if (pwError) throw pwError;
      if (client) {
        await updateOwnClient(client.id, { consent_auto_contact: true });
      }
      setDone(true);
      window.history.replaceState({}, "", "/");
      window.setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return <div style={{ padding: 40, color: "rgba(246,244,239,0.5)" }}>Vérification du lien…</div>;
  }

  return (
    <div style={{ minHeight: 620, background: TOKENS.ink, borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ maxWidth: 420, width: "100%" }}>
        <SectionHeader
          eyebrow="Activation du compte"
          title={client ? `Bienvenue, ${client.nom.split(" ")[0]}` : "Définir votre mot de passe"}
          subtitle="Choisissez votre mot de passe pour accéder à votre espace SYNCHRO."
          accent={TOKENS.sage}
        />
        <ErrorNote text={error} />
        {done ? (
          <div style={{ color: TOKENS.sage, fontSize: 14 }}>Compte activé ! Redirection…</div>
        ) : (
          <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Nouveau mot de passe (8 caractères min.)" style={inputStyle} required minLength={8} />
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirmez le mot de passe" style={inputStyle} required minLength={8} />
            <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 12.5, color: "rgba(246,244,239,0.6)", lineHeight: 1.5, marginTop: 6 }}>
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: 2 }} />
              J'accepte d'être contacté(e) par mon coach par SMS, appel ou WhatsApp pour des relances liées à mon
              accompagnement (conformément au RGPD, vous pouvez retirer ce consentement à tout moment).
            </label>
            <button type="submit" disabled={busy} style={{ ...primaryBtn(TOKENS.sage), opacity: busy ? 0.6 : 1, marginTop: 8 }}>
              {busy ? "…" : "Activer mon compte"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
