import { useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { TOKENS, inputStyle, primaryBtn, ghostIconBtn } from "../../styles/tokens";
import { SectionHeader, ErrorNote } from "../../components/Shared";

export function ClientAuth({ onBack }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) throw err;
    } catch (err) {
      setError(err.message || "Identifiants invalides.");
    } finally {
      setBusy(false);
    }
  };

  const forgotPassword = async () => {
    if (!email) {
      setError("Renseignez votre email d'abord.");
      return;
    }
    setError("");
    setInfo("");
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/activer`,
    });
    if (err) setError(err.message);
    else setInfo("Un email de réinitialisation vient de vous être envoyé.");
  };

  return (
    <div style={{ minHeight: 620, background: TOKENS.ink, borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, position: "relative" }}>
      <button onClick={onBack} style={{ ...ghostIconBtn, position: "absolute", top: 20, left: 24, fontSize: 12.5, color: "rgba(246,244,239,0.4)" }}>
        ← Changer d'espace
      </button>
      <div style={{ maxWidth: 400, width: "100%" }}>
        <SectionHeader eyebrow="Espace client" title="Connexion" subtitle="Votre coach vous a envoyé un lien d'activation par email lors de votre inscription." accent={TOKENS.sage} />
        <ErrorNote text={error} />
        {info && (
          <div style={{ padding: "10px 14px", borderRadius: 10, background: "rgba(107,143,113,0.15)", border: "1px solid rgba(107,143,113,0.4)", color: TOKENS.sage, fontSize: 13, marginBottom: 14 }}>
            {info}
          </div>
        )}
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" style={inputStyle} required />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mot de passe" style={inputStyle} required />
          <button type="submit" disabled={busy} style={{ ...primaryBtn(TOKENS.sage), opacity: busy ? 0.6 : 1 }}>
            {busy ? "…" : "Se connecter"}
          </button>
        </form>
        <div style={{ marginTop: 16, textAlign: "center" }}>
          <button onClick={forgotPassword} style={{ background: "none", border: "none", color: "rgba(246,244,239,0.45)", cursor: "pointer", fontSize: 12.5, textDecoration: "underline" }}>
            Mot de passe oublié ?
          </button>
        </div>
      </div>
    </div>
  );
}
