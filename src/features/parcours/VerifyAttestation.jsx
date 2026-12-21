import { useEffect, useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { TOKENS, primaryBtn } from "../../styles/tokens";
import { verifierAttestation } from "../../lib/parcoursApi";
import { fmtDate } from "./ui";

// Code QR dessiné localement (aucun service externe : rien ne quitte le navigateur).
function QrCode({ text, size = 120 }) {
  const svg = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }, [text]);
  return <div role="img" aria-label="Code QR de vérification" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

const PRINT_CSS = `
@media print {
  @page { size: A4 landscape; margin: 10mm; }
  body { background: #fff !important; }
  body * { visibility: hidden !important; }
  #attestation, #attestation * { visibility: visible !important; }
  #attestation { position: fixed; left: 0; top: 0; width: 100%; box-shadow: none !important; border-radius: 0 !important; }
}
`;

// Page publique : n'importe qui (employeur, partenaire) peut vérifier une attestation avec son code.
export function VerifyAttestation({ code }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const url = `${window.location.origin}/verifier/${encodeURIComponent(code.toUpperCase())}`;

  useEffect(() => {
    verifierAttestation(code)
      .then(setData)
      .catch((e) => setError(e.status === 404 ? "Aucune attestation ne correspond à ce code. Vérifiez qu'il est bien recopié." : e.message));
  }, [code]);

  return (
    <div style={{ padding: "34px 28px 44px", background: TOKENS.ink, minHeight: 520 }}>
      <style>{PRINT_CSS}</style>
      {error && (
        <div role="alert" style={{ maxWidth: 560, margin: "40px auto", padding: 24, borderRadius: 14, border: `1px solid ${TOKENS.clay}`, color: TOKENS.paper, textAlign: "center" }}>
          <h1 style={{ fontFamily: "'Fraunces', serif", fontSize: 24, margin: "0 0 8px", color: TOKENS.clayText }}>Attestation introuvable</h1>
          <p style={{ margin: 0, lineHeight: 1.6 }}>{error}</p>
        </div>
      )}
      {!error && !data && <div style={{ textAlign: "center", color: "rgba(246,244,239,0.62)", padding: 40 }}>Vérification en cours…</div>}
      {data && (
        <>
          <div style={{ maxWidth: 820, margin: "0 auto 18px", textAlign: "center", color: TOKENS.sageText, fontWeight: 700, fontSize: 14 }}>✓ Attestation authentique : elle a bien été délivrée par SYNCHRO.</div>
          <div
            id="attestation"
            style={{ maxWidth: 820, margin: "0 auto", padding: "46px 52px", background: TOKENS.paper, color: TOKENS.ink, borderRadius: 6, border: `10px double ${TOKENS.ember}`, boxShadow: "0 12px 40px rgba(0,0,0,0.35)", textAlign: "center", boxSizing: "border-box" }}
          >
            <div style={{ fontSize: 12.5, letterSpacing: 3, textTransform: "uppercase", fontWeight: 700, color: "#A34A0B" }}>Attestation de compétences</div>
            <p style={{ margin: "26px 0 6px", fontSize: 15 }}>Il est certifié que</p>
            <h1 style={{ fontFamily: "'Fraunces', serif", fontSize: 40, margin: "0 0 10px", fontWeight: 600 }}>{data.nom}</h1>
            <p style={{ margin: "0 0 6px", fontSize: 15 }}>a validé les 4 niveaux du parcours</p>
            <h2 style={{ fontFamily: "'Fraunces', serif", fontSize: 22, margin: "0 0 22px", fontWeight: 600, color: TOKENS.slate }}>{data.parcours}</h2>
            <p style={{ margin: 0, fontSize: 13.5, color: TOKENS.slate }}>Délivrée le {fmtDate(data.delivree_le)}</p>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 34, gap: 16, textAlign: "left", flexWrap: "wrap" }}>
              <div style={{ fontSize: 12, color: TOKENS.slate, lineHeight: 1.6 }}>
                Code de vérification
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 18, fontWeight: 700, color: TOKENS.ink, letterSpacing: 2 }}>{code.toUpperCase()}</div>
                Vérifiable sur
                <div style={{ wordBreak: "break-all", color: TOKENS.ink }}>{url}</div>
              </div>
              <QrCode text={url} />
            </div>
          </div>
          <div style={{ textAlign: "center", marginTop: 22 }}>
            <button onClick={() => window.print()} style={primaryBtn(TOKENS.ember)}>
              Imprimer / Enregistrer en PDF
            </button>
            <div style={{ marginTop: 10, fontSize: 12.5, color: "rgba(246,244,239,0.62)" }}>Dans la fenêtre d'impression, choisissez « Enregistrer au format PDF » comme imprimante.</div>
          </div>
        </>
      )}
    </div>
  );
}
