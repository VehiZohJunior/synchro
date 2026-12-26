// Conversation client ↔ consultant : même écran des deux côtés (MON ESPACE PERSO et dossier client).
// Mes messages à droite, ceux de l'autre à gauche ; « lu » sous mon dernier message lu ; je supprime seulement les miens.
import { useEffect, useRef, useState } from "react";
import { TOKENS, secondaryBtn } from "../../styles/tokens";
import { MUTED, champ, useBoutonPrincipal } from "../suivi/ui";
import { MAX_MESSAGE } from "../../../shared/messages.js";
import { waLink } from "../../lib/reminders";

const PAR_PAGE = 50;
const jourDe = (iso) => {
  const t = new Date(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const heureDe = (iso) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

export function Conversation({ m, moi, accent = TOKENS.sage, lectureSeule = false, client }) {
  const btnP = useBoutonPrincipal();
  const [texte, setTexte] = useState("");
  const [erreur, setErreur] = useState("");
  const [choisi, setChoisi] = useState(null); // message dont on montre « Supprimer »
  const [aSupprimer, setASupprimer] = useState(null);
  const [nombre, setNombre] = useState(PAR_PAGE);
  // Ce qui était déjà lu en arrivant (pris une fois, dès que la conversation est chargée) : le reste est « nouveau ».
  const luOuverture = useRef(null);
  if (luOuverture.current === null && m.charge) luOuverture.current = m.lu?.[moi] || "";
  const luAOuverture = luOuverture.current ?? "\uffff";
  const bas = useRef(null);
  const autre = moi === "coach" ? "client" : "coach";
  const nomAutre = moi === "coach" ? (client?.nom || "Le client").split(" ")[0] : "Votre consultant";

  // Ouvrir la conversation = lire les messages reçus (jamais dans l'aperçu du consultant).
  const nbNonLus = m.nonLus.length;
  useEffect(() => {
    if (!lectureSeule && m.charge && nbNonLus) m.marquerLu();
  }, [lectureSeule, m.charge, nbNonLus]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = m.messages.length;
  useEffect(() => {
    bas.current?.scrollIntoView({ block: "nearest" });
  }, [total]);

  const envoyer = (e) => {
    e.preventDefault();
    const t = texte.trim();
    if (!t) return setErreur("Écrivez votre message.");
    if (t.length > MAX_MESSAGE) return setErreur(`Message trop long (${MAX_MESSAGE} caractères au plus).`);
    setErreur("");
    m.ecrire(t);
    setTexte("");
  };

  const visibles = m.messages.slice(-nombre);
  const dernierMienLu = [...m.messages].reverse().find((x) => x.auteur === moi && !x.supprime && x.created_at && x.created_at <= (m.lu?.[autre] || ""));
  let jourPrecedent = "";

  return (
    <div style={{ maxWidth: 680 }}>
      {m.messages.length > nombre && (
        <button type="button" onClick={() => setNombre(nombre + PAR_PAGE)} style={{ ...secondaryBtn, fontSize: 12.5, padding: "6px 12px", marginBottom: 12 }}>
          Voir les messages plus anciens
        </button>
      )}
      {!m.charge && m.messages.length === 0 ? (
        <div style={{ color: MUTED, fontSize: 13.5 }}>Chargement…</div>
      ) : m.messages.length === 0 ? (
        <div style={{ color: MUTED, fontSize: 14, lineHeight: 1.55, padding: "6px 0 14px" }}>
          {moi === "coach" ? "Aucun message pour l'instant. Écrivez au client : il le verra dans son espace." : "Aucun message pour l'instant. Écrivez à votre consultant : une question, une difficulté, une bonne nouvelle."}
        </div>
      ) : (
        <div role="log" aria-label="Conversation" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {visibles.map((x) => {
            const mien = x.auteur === moi;
            const quand = x.created_at || x.local_le || "";
            const jour = quand ? jourDe(quand) : "";
            const enTete = jour && jour !== jourPrecedent;
            if (jour) jourPrecedent = jour;
            const nouveau = !mien && x.created_at && x.created_at > luAOuverture && !x.supprime;
            return (
              <div key={x.id}>
                {enTete && <div style={{ textAlign: "center", fontSize: 11.5, color: MUTED, margin: "12px 0 6px" }}>{jour}</div>}
                <div style={{ display: "flex", flexDirection: "column", alignItems: mien ? "flex-end" : "flex-start" }}>
                  <button
                    type="button"
                    disabled={!mien || x.supprime || lectureSeule}
                    onClick={() => (setChoisi(choisi === x.id ? null : x.id), setASupprimer(null))}
                    aria-label={mien && !x.supprime && !lectureSeule ? "Mon message : appuyer pour le supprimer" : undefined}
                    style={{
                      all: "unset",
                      boxSizing: "border-box",
                      maxWidth: "82%",
                      padding: "9px 12px",
                      borderRadius: mien ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                      background: x.supprime ? "transparent" : mien ? "rgba(107,143,113,0.28)" : "rgba(255,255,255,0.07)",
                      border: x.supprime ? "1px dashed rgba(255,255,255,0.18)" : nouveau ? `1px solid ${accent}` : "1px solid transparent",
                      color: x.supprime ? MUTED : TOKENS.paper,
                      fontStyle: x.supprime ? "italic" : "normal",
                      fontSize: 14.5,
                      lineHeight: 1.5,
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                      cursor: mien && !x.supprime && !lectureSeule ? "pointer" : "default",
                    }}
                  >
                    {x.supprime ? "Message supprimé" : x.texte}
                  </button>
                  <div style={{ fontSize: 11.5, color: MUTED, margin: "3px 4px 6px" }}>
                    {mien ? "Vous" : nomAutre}
                    {x.created_at ? ` · ${heureDe(x.created_at)}` : ""}
                    {x.enAttente && <span style={{ color: TOKENS.ember }}> · en attente d'envoi</span>}
                    {nouveau && <span style={{ color: accent, fontWeight: 700 }}> · nouveau</span>}
                    {dernierMienLu && dernierMienLu.id === x.id && <span style={{ color: TOKENS.sageText }}> · lu</span>}
                  </div>
                  {choisi === x.id && mien && !x.supprime && !lectureSeule && (
                    <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
                      {aSupprimer === x.id ? (
                        <>
                          <button type="button" onClick={() => (m.supprimer(x.id), setChoisi(null), setASupprimer(null))} style={{ ...secondaryBtn, padding: "5px 10px", fontSize: 12, color: TOKENS.clayText }}>
                            Oui, supprimer ce message
                          </button>
                          <button type="button" onClick={() => setChoisi(null)} style={{ ...secondaryBtn, padding: "5px 10px", fontSize: 12 }}>
                            Non
                          </button>
                        </>
                      ) : (
                        <button type="button" onClick={() => setASupprimer(x.id)} style={{ ...secondaryBtn, padding: "5px 10px", fontSize: 12 }}>
                          Supprimer
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div ref={bas} />

      {!lectureSeule && (
        <form onSubmit={envoyer} style={{ marginTop: 14, borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 12 }}>
          <label htmlFor={`msg-${moi}`} style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
            {moi === "coach" ? "Message au client" : "Message à mon consultant"}
          </label>
          <textarea
            id={`msg-${moi}`}
            value={texte}
            onChange={(e) => (setTexte(e.target.value), setErreur(""))}
            rows={3}
            maxLength={MAX_MESSAGE + 200}
            placeholder={moi === "coach" ? "Votre message au client…" : "Votre message…"}
            style={{ ...champ, resize: "vertical", fontFamily: "'Inter', sans-serif", fontSize: 16, lineHeight: 1.5 }}
          />
          {texte.length > MAX_MESSAGE - 200 && (
            <div style={{ fontSize: 12, color: texte.length > MAX_MESSAGE ? TOKENS.clayText : MUTED, marginTop: 4 }}>
              {texte.length} / {MAX_MESSAGE} caractères
            </div>
          )}
          {(erreur || m.erreur) && (
            <div role="alert" style={{ fontSize: 13, color: TOKENS.clayText, marginTop: 6 }}>
              {erreur || m.erreur}
            </div>
          )}
          {m.statut === "hors-ligne" && <div style={{ fontSize: 12.5, color: TOKENS.ember, marginTop: 6 }}>Sans réseau : vos messages partiront dès que le réseau revient.</div>}
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
            <button type="submit" style={{ ...btnP(accent), minHeight: 46, flex: "1 1 160px", color: "#16130f" }}>
              Envoyer
            </button>
            {moi === "coach" && client?.telephone && (
              <a
                href={waLink(client.telephone, `Bonjour ${(client.nom || "").split(" ")[0]}, vous avez un nouveau message dans votre espace SYNCHRO : ${window.location.origin}/espace`)}
                target="_blank"
                rel="noopener noreferrer"
                style={{ ...secondaryBtn, minHeight: 46, display: "inline-flex", alignItems: "center", textDecoration: "none", boxSizing: "border-box" }}
              >
                Prévenir sur WhatsApp
              </a>
            )}
          </div>
          {moi === "coach" && !client?.telephone && <div style={{ fontSize: 12, color: MUTED, marginTop: 6 }}>Ajoutez le numéro du client dans sa fiche pour pouvoir le prévenir sur WhatsApp.</div>}
        </form>
      )}
    </div>
  );
}
