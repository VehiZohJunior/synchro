import { useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { TOKENS, inputStyle, primaryBtn, ghostIconBtn } from "../../styles/tokens";
import { SectionHeader, ErrorNote } from "../../components/Shared";

export function CoachAuth({ onBack }) {
  const [mode, setMode] = useState("login"); // login | signup
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nom, setNom] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { role: "coach", nom } },
        });
        if (err) throw err;
        if (!data.session) {
          setInfo("Compte créé. Vérifiez votre boîte mail pour confirmer votre adresse avant de vous connecter.");
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
      }
    } catch (err) {
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: 620, background: TOKENS.ink, borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, position: "relative" }}>
      <button onClick={onBack} style={{ ...ghostIconBtn, position: "absolute", top: 20, left: 24, fontSize: 12.5, color: "rgba(246,244,239,0.4)" }}>
        ← Changer d'espace
      </button>
      <div style={{ maxWidth: 400, width: "100%" }}>
        <SectionHeader
          eyebrow="Espace coach"
          title={mode === "login" ? "Connexion" : "Créer votre compte"}
          subtitle="Vos tâches, vos habitudes, et la vue sur tous vos clients."
        />
        <ErrorNote text={error} />
        {info && (
          <div style={{ padding: "10px 14px", borderRadius: 10, background: "rgba(107,143,113,0.15)", border: "1px solid rgba(107,143,113,0.4)", color: TOKENS.sage, fontSize: 13, marginBottom: 14 }}>
            {info}
          </div>
        )}
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {mode === "signup" && (
            <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Votre nom" style={inputStyle} required />
          )}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" style={inputStyle} required />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mot de passe"
            style={inputStyle}
            required
            minLength={8}
          />
          <button type="submit" disabled={busy} style={{ ...primaryBtn(), opacity: busy ? 0.6 : 1 }}>
            {busy ? "…" : mode === "login" ? "Se connecter" : "Créer mon compte"}
          </button>
        </form>
        <div style={{ marginTop: 16, fontSize: 12.5, color: "rgba(246,244,239,0.5)", textAlign: "center" }}>
          {mode === "login" ? (
            <>
              Pas encore de compte ?{" "}
              <button onClick={() => setMode("signup")} style={{ background: "none", border: "none", color: TOKENS.ember, cursor: "pointer", fontSize: 12.5, textDecoration: "underline" }}>
                En créer un
              </button>
            </>
          ) : (
            <>
              Déjà un compte ?{" "}
              <button onClick={() => setMode("login")} style={{ background: "none", border: "none", color: TOKENS.ember, cursor: "pointer", fontSize: 12.5, textDecoration: "underline" }}>
                Se connecter
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
