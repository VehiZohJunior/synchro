import { TOKENS } from "../../styles/tokens";
import { SectionHeader } from "../../components/Shared";
import { Card, Kind, FicheBody } from "./ui";

export function StylesLibrary({ familles }) {
  let n = 0;
  return (
    <div>
      <SectionHeader
        eyebrow="Bibliothèque"
        title="Les styles de leadership"
        subtitle="33 styles en 4 familles. Touchez un style pour voir sa description, ses avantages, ses inconvénients et des suggestions d'amélioration."
        accent={TOKENS.sage}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {(familles || []).map((fam) => (
          <Card key={fam.id}>
            <Kind>
              Famille {fam.id} · {fam.module}
            </Kind>
            <h2 style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper, fontSize: 20, margin: "4px 0 12px" }}>{fam.titre}</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {fam.fiches.map((fi) => {
                n += 1;
                return (
                  <details key={fi.id} style={{ borderRadius: 10, border: "1px solid rgba(255,255,255,0.08)", padding: "10px 14px", background: "rgba(255,255,255,0.02)" }}>
                    <summary style={{ cursor: "pointer", color: TOKENS.paper, display: "flex", alignItems: "center", gap: 12, listStyle: "none" }}>
                      <span style={{ width: 26, height: 26, borderRadius: "50%", background: "rgba(107,143,113,0.25)", color: TOKENS.sageText, fontWeight: 700, fontSize: 12, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        {n}
                      </span>
                      <span>
                        <b>{fi.nom}</b>
                        <br />
                        <span style={{ fontSize: 12, color: "rgba(246,244,239,0.62)" }}>{fi.auteurs}</span>
                      </span>
                    </summary>
                    <FicheBody fiche={fi} />
                  </details>
                );
              })}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
