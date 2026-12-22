import { useState } from "react";
import { TOKENS, inputStyle, primaryBtn } from "../../styles/tokens";
import { SectionHeader, ErrorNote } from "../../components/Shared";
import { Card } from "./ui";
import { rejoindreCohorte } from "../../lib/parcoursApi";

export function JoinCohort({ defaultName, onJoined }) {
  const [nom, setNom] = useState(defaultName || "");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await rejoindreCohorte(code.trim(), nom.trim());
      await onJoined();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <SectionHeader
        eyebrow="Parcours"
        title="Bienvenue dans votre parcours de leadership"
        subtitle="Quatre niveaux, des activités courtes et un profil personnel. Votre consultant valide chaque niveau."
        accent={TOKENS.sage}
      />
      <Card style={{ maxWidth: 460 }}>
        <ErrorNote text={error} />
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label style={{ fontSize: 13, color: "rgba(246,244,239,0.7)" }}>
            Votre nom, tel qu'il apparaîtra sur l'attestation
            <input value={nom} onChange={(e) => setNom(e.target.value)} required maxLength={80} autoComplete="name" style={{ ...inputStyle, width: "100%", marginTop: 6 }} />
          </label>
          <label style={{ fontSize: 13, color: "rgba(246,244,239,0.7)" }}>
            Code de votre cohorte (donné par votre consultant)
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              maxLength={24}
              placeholder="Exemple : K7M2QX9A"
              style={{ ...inputStyle, width: "100%", marginTop: 6, textTransform: "uppercase" }}
            />
          </label>
          <button type="submit" disabled={busy} style={{ ...primaryBtn(TOKENS.sage), opacity: busy ? 0.6 : 1 }}>
            {busy ? "…" : "Commencer le parcours"}
          </button>
        </form>
      </Card>
    </div>
  );
}
