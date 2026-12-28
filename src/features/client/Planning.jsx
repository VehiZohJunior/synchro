// MON ESPACE PERSO — Mon agenda : le client note ce qu'il veut planifier et ne pas oublier.
// SYNCHRO range tout par date (en retard / aujourd'hui / à venir) et met en avant les rappels.
// Enregistrement immédiat sur l'appareil, envoi automatique au retour du réseau (voir lib/planningStore).
import { useState, useEffect } from "react";
import { TOKENS, inputStyle, secondaryBtn } from "../../styles/tokens";
import { Carte, Libelle, Puce, MUTED, fmtJour, aujourdhui, useBoutonPrincipal } from "../../components/suivi/ui";
import { EmptyState } from "../../components/Shared";
import { RAPPELS, FREQUENCES, classer, libelleEcheance, occurrencesSerie } from "../../../shared/planning.js";
import { usePlanning } from "../../lib/planningStore";
import { etatPush, activerPush, couperPush } from "../../lib/push";

const VERT = TOKENS.sage;
const ARGILE = "rgba(180,101,74,0.5)";

function Titre({ sur, titre, texte }) {
  return (
    <div style={{ marginBottom: 22 }}>
      {sur && <div style={{ fontSize: 11.5, color: VERT, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>{sur}</div>}
      <h2 style={{ fontFamily: "'Fraunces', serif", fontSize: 28, fontWeight: 600, color: TOKENS.paper, margin: 0, lineHeight: 1.15 }}>{titre}</h2>
      {texte && <p style={{ fontSize: 14, color: MUTED, margin: "8px 0 0", lineHeight: 1.55, maxWidth: 620 }}>{texte}</p>}
    </div>
  );
}

function Statut({ p }) {
  const [texte, couleur] =
    p.statut === "erreur"
      ? [p.erreur, TOKENS.clayText]
      : p.statut === "hors-ligne"
        ? ["Sans réseau : gardé sur cet appareil, envoi automatique au retour du réseau", TOKENS.ember]
        : p.statut === "envoi"
          ? ["Enregistrement…", MUTED]
          : ["Enregistré ✓", TOKENS.sageText];
  return (
    <div role="status" aria-live="polite" style={{ fontSize: 12.5, color: couleur, fontWeight: 600, minHeight: 18, marginBottom: 12 }}>
      {texte}
    </div>
  );
}

function libelleRappel(j) {
  return RAPPELS.find((r) => r.key === j)?.label || "";
}

function CarteActivite({ a, accent, lectureSeule, coach, onFait, onSupprimer, onSupprimerSerie }) {
  const fait = a.statut === "fait";
  const parCoach = a.auteur === "coach";
  // Le client agit sur tout ; le consultant (en aperçu) n'agit que sur ses propres ajouts.
  const peutGerer = !lectureSeule || (coach && parCoach);
  return (
    <Carte style={{ padding: 14, opacity: fait ? 0.7 : 1 }} accent={accent}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, color: TOKENS.paper, fontWeight: 700, lineHeight: 1.4, textDecoration: fait ? "line-through" : "none" }}>{a.titre}</div>
          <div style={{ marginTop: 6 }}>
            <Puce color={fait ? MUTED : accent === ARGILE ? TOKENS.clayText : TOKENS.sand}>
              {fait ? `Fait le ${fmtJour(a.date)}` : libelleEcheance(a)}
            </Puce>
            {!fait && a.heure && <Puce color={MUTED}>{a.heure}</Puce>}
            {!fait && a.rappel_jours_avant > 0 && <Puce color={MUTED}>Rappel : {libelleRappel(a.rappel_jours_avant).toLowerCase()}</Puce>}
            {a.serie_id && <Puce color={MUTED}>↻ Série</Puce>}
            {parCoach && <Puce color={TOKENS.sageText}>Par le consultant</Puce>}
          </div>
          {a.note && <div style={{ fontSize: 13, color: MUTED, marginTop: 8, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{a.note}</div>}
        </div>
      </div>
      {peutGerer && (
        <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
          {!lectureSeule && (
            <button
              type="button"
              aria-pressed={fait}
              onClick={() => onFait(a)}
              style={{ ...secondaryBtn, flex: 1, minWidth: 140, padding: "7px 0", fontSize: 12.5, borderColor: fait ? VERT : "rgba(255,255,255,0.15)", color: fait ? TOKENS.sageText : MUTED, background: fait ? "rgba(107,143,113,0.12)" : "transparent" }}
            >
              {fait ? "Fait ✓" : "Marquer comme fait"}
            </button>
          )}
          <button type="button" onClick={() => onSupprimer(a)} aria-label={`Supprimer ${a.titre}`} style={{ ...secondaryBtn, padding: "7px 12px", fontSize: 12.5, color: MUTED }}>
            Supprimer
          </button>
          {a.serie_id && !fait && (
            <button type="button" onClick={() => onSupprimerSerie(a)} aria-label={`Supprimer la série ${a.titre}`} style={{ ...secondaryBtn, padding: "7px 12px", fontSize: 12.5, color: MUTED }}>
              Supprimer la série
            </button>
          )}
        </div>
      )}
    </Carte>
  );
}

function Groupe({ titre, couleur, activites, accent, lectureSeule, coach, onFait, onSupprimer, onSupprimerSerie }) {
  if (!activites.length) return null;
  return (
    <div style={{ marginBottom: 22 }}>
      <Libelle color={couleur}>
        {titre} · {activites.length}
      </Libelle>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {activites.map((a) => (
          <CarteActivite key={a.id} a={a} accent={accent} lectureSeule={lectureSeule} coach={coach} onFait={onFait} onSupprimer={onSupprimer} onSupprimerSerie={onSupprimerSerie} />
        ))}
      </div>
    </div>
  );
}

function BlocNotifications({ clientId, btnP }) {
  const [etat, setEtat] = useState(null); // { supporte, permission, abonne }
  const [occupe, setOccupe] = useState(false);
  const [msg, setMsg] = useState(null); // { texte, couleur }

  useEffect(() => {
    let vivant = true;
    etatPush().then((e) => vivant && setEtat(e));
    return () => { vivant = false; };
  }, []);

  if (!etat) return null;

  const rafraichir = async () => setEtat(await etatPush());

  const activer = async () => {
    setOccupe(true); setMsg(null);
    try {
      await activerPush(clientId);
      await rafraichir();
      setMsg({ texte: "C'est bon : vous serez prévenu(e) sur ce téléphone. 👍", couleur: TOKENS.sageText });
    } catch (e) {
      setMsg({ texte: e.message || "Impossible d'activer les notifications.", couleur: TOKENS.clayText });
    } finally { setOccupe(false); }
  };

  const couper = async () => {
    setOccupe(true); setMsg(null);
    try {
      await couperPush(clientId);
      await rafraichir();
      setMsg({ texte: "Notifications coupées sur cet appareil.", couleur: MUTED });
    } catch (e) {
      setMsg({ texte: e.message || "Impossible de couper les notifications.", couleur: TOKENS.clayText });
    } finally { setOccupe(false); }
  };

  return (
    <Carte style={{ marginBottom: 24 }} accent="rgba(226,113,29,0.4)">
      <Libelle color={TOKENS.ember}>Rappels sur ce téléphone</Libelle>
      {!etat.supporte ? (
        <p style={{ fontSize: 13.5, color: MUTED, margin: "6px 0 0", lineHeight: 1.55 }}>
          Ce navigateur ne gère pas les notifications. Astuce : installez l'application sur l'écran d'accueil pour en profiter.
        </p>
      ) : etat.abonne ? (
        <>
          <p style={{ fontSize: 13.5, color: MUTED, margin: "6px 0 12px", lineHeight: 1.55 }}>
            Ce téléphone est prévenu les jours où une activité est à rappeler (matin, midi et soir).
          </p>
          <button type="button" onClick={couper} disabled={occupe} style={{ ...secondaryBtn, fontSize: 13 }}>
            {occupe ? "…" : "Ne plus être prévenu sur ce téléphone"}
          </button>
        </>
      ) : (
        <>
          <p style={{ fontSize: 13.5, color: MUTED, margin: "6px 0 12px", lineHeight: 1.55 }}>
            Soyez prévenu(e) même quand l'application est fermée, les jours où une activité est à rappeler (matin, midi et soir).
          </p>
          <button type="button" onClick={activer} disabled={occupe} style={{ ...btnP(TOKENS.ember), opacity: occupe ? 0.6 : 1 }}>
            {occupe ? "…" : "Me prévenir sur ce téléphone"}
          </button>
        </>
      )}
      {msg && <div role="status" aria-live="polite" style={{ fontSize: 12.5, color: msg.couleur, fontWeight: 600, marginTop: 10 }}>{msg.texte}</div>}
    </Carte>
  );
}

const FORM_VIDE = () => ({ titre: "", date: aujourdhui(), heure: "", note: "", rappel: 0, repeter: false, frequence: "semaine", fin: "" });

export function Planning({ clientId, lectureSeule, coach = false }) {
  const btnP = useBoutonPrincipal();
  const p = usePlanning(clientId);
  const [f, setF] = useState(FORM_VIDE);
  const [voirFaites, setVoirFaites] = useState(false);
  const g = classer(p.activites);
  const majF = (champ, v) => setF((prev) => ({ ...prev, [champ]: v }));

  const nbOccurrences = f.repeter ? occurrencesSerie(f.date, f.frequence, f.fin).length : 0;
  const serieIncomplete = f.repeter && nbOccurrences === 0;
  const prete = f.titre.trim() && f.date && !serieIncomplete;

  const ajouter = () => {
    const titre = f.titre.trim();
    if (!prete) return;
    const base = { titre, date: f.date, heure: f.heure || null, note: f.note.trim(), rappel_jours_avant: f.rappel, statut: "a_faire", ...(coach ? { auteur: "coach" } : {}) };
    if (f.repeter) {
      if (!p.noterSerie(base, f.frequence, f.fin)) return;
    } else {
      p.noter(base);
    }
    setF(FORM_VIDE());
  };
  const supprimer = (a) => {
    if (typeof window !== "undefined" && !window.confirm(`Supprimer « ${a.titre} » de votre agenda ?`)) return;
    p.supprimer(a.id);
  };
  const supprimerSerie = (a) => {
    const n = p.activites.filter((x) => x.serie_id === a.serie_id && x.statut !== "fait" && x.date >= aujourdhui()).length;
    if (typeof window !== "undefined" && !window.confirm(`Supprimer les ${n} occurrences à venir de « ${a.titre} » ? (ce qui est déjà fait est gardé)`)) return;
    p.supprimerSerie(a.serie_id);
  };

  const vide = p.charge && p.activites.length === 0;

  return (
    <div>
      <Titre
        sur="Accompagnement"
        titre="Mon agenda"
        texte="Notez tout ce que vous ne voulez pas oublier, avec sa date. SYNCHRO le range par échéance et vous le rappelle : à chaque ouverture, vous voyez ce qui est en retard, ce qui est pour aujourd'hui et ce qui arrive."
      />

      {!lectureSeule && <Statut p={p} />}

      {!lectureSeule && <BlocNotifications clientId={clientId} btnP={btnP} />}

      {(!lectureSeule || coach) && (
        <Carte style={{ marginBottom: 24 }} accent="rgba(107,143,113,0.35)">
          <Libelle>{coach ? "Ajouter une activité pour ce client" : "Ajouter une activité"}</Libelle>
          {coach && (
            <p style={{ fontSize: 13, color: MUTED, margin: "0 0 10px", lineHeight: 1.5 }}>
              Elle apparaîtra dans l'agenda du client, avec la mention « Par le consultant ». Vous pourrez la retirer ici ; le client, lui, la gère comme les siennes.
            </p>
          )}
          <input
            value={f.titre}
            onChange={(e) => majF("titre", e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ajouter()}
            placeholder={coach ? "Ce que le client ne doit pas oublier (ex. : envoyer son tableau de caisse)" : "Ce que je ne veux pas oublier (ex. : appeler le fournisseur)"}
            aria-label="Titre de l'activité"
            style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: 10 }}
          />
          <div className="synchro-grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 10, marginBottom: 10 }}>
            <label style={{ fontSize: 12, color: MUTED }}>
              Date
              <input type="date" value={f.date} onChange={(e) => majF("date", e.target.value)} aria-label="Date de l'activité" style={{ ...inputStyle, width: "100%", marginTop: 4, boxSizing: "border-box" }} />
            </label>
            <label style={{ fontSize: 12, color: MUTED }}>
              Heure (facultatif)
              <input type="time" value={f.heure} onChange={(e) => majF("heure", e.target.value)} aria-label="Heure de l'activité" style={{ ...inputStyle, width: "100%", marginTop: 4, boxSizing: "border-box" }} />
            </label>
            <label style={{ fontSize: 12, color: MUTED }}>
              Me rappeler
              <select value={f.rappel} onChange={(e) => majF("rappel", Number(e.target.value))} aria-label="Quand me rappeler" style={{ ...inputStyle, width: "100%", marginTop: 4, boxSizing: "border-box" }}>
                {RAPPELS.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <textarea
            value={f.note}
            onChange={(e) => majF("note", e.target.value)}
            placeholder="Une précision (facultatif)"
            aria-label="Note (facultatif)"
            rows={2}
            style={{ ...inputStyle, width: "100%", boxSizing: "border-box", resize: "vertical", fontFamily: "'Inter', sans-serif", lineHeight: 1.5, marginBottom: 10 }}
          />

          <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 12, marginBottom: 10 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: TOKENS.paper, cursor: "pointer" }}>
              <input type="checkbox" checked={f.repeter} onChange={(e) => majF("repeter", e.target.checked)} aria-label="Répéter cette activité" style={{ width: 16, height: 16, accentColor: VERT }} />
              Répéter cette activité
            </label>
            {f.repeter && (
              <>
                <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10, marginTop: 10 }}>
                  <label style={{ fontSize: 12, color: MUTED }}>
                    Fréquence
                    <select value={f.frequence} onChange={(e) => majF("frequence", e.target.value)} aria-label="Fréquence de répétition" style={{ ...inputStyle, width: "100%", marginTop: 4, boxSizing: "border-box" }}>
                      {FREQUENCES.map((fr) => (
                        <option key={fr.key} value={fr.key}>
                          {fr.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label style={{ fontSize: 12, color: MUTED }}>
                    Jusqu'au
                    <input type="date" value={f.fin} min={f.date} onChange={(e) => majF("fin", e.target.value)} aria-label="Répéter jusqu'au" style={{ ...inputStyle, width: "100%", marginTop: 4, boxSizing: "border-box" }} />
                  </label>
                </div>
                <div style={{ fontSize: 12.5, color: nbOccurrences ? MUTED : TOKENS.clayText, marginTop: 8, lineHeight: 1.5 }}>
                  {!f.fin
                    ? "Choisissez jusqu'à quelle date répéter."
                    : nbOccurrences === 0
                      ? "La date de fin doit être après la date de début."
                      : `${nbOccurrences} activité${nbOccurrences > 1 ? "s" : ""} ${f.frequence === "semaine" ? "chaque semaine" : "chaque mois"} seront créées (vous pourrez tout supprimer d'un geste).`}
                </div>
              </>
            )}
          </div>

          <button onClick={ajouter} disabled={!prete} style={{ ...btnP(VERT), opacity: !prete ? 0.5 : 1 }}>
            {coach
              ? f.repeter ? "Ajouter la série à l'agenda du client" : "Ajouter à l'agenda du client"
              : f.repeter ? "Ajouter la série à mon agenda" : "Ajouter à mon agenda"}
          </button>
        </Carte>
      )}

      {vide && <EmptyState text={lectureSeule ? "Ce client n'a encore rien noté dans son agenda." : "Votre agenda est vide. Notez une première activité ci-dessus."} />}

      <Groupe titre="En retard" couleur={TOKENS.clayText} activites={g.enRetard} accent={ARGILE} lectureSeule={lectureSeule} coach={coach} onFait={p.basculerFait} onSupprimer={supprimer} onSupprimerSerie={supprimerSerie} />
      <Groupe titre="Aujourd'hui" couleur={TOKENS.ember} activites={g.aujourdhui} accent="rgba(226,113,29,0.45)" lectureSeule={lectureSeule} coach={coach} onFait={p.basculerFait} onSupprimer={supprimer} onSupprimerSerie={supprimerSerie} />
      <Groupe titre="À venir" couleur={MUTED} activites={g.aVenir} accent={undefined} lectureSeule={lectureSeule} coach={coach} onFait={p.basculerFait} onSupprimer={supprimer} onSupprimerSerie={supprimerSerie} />

      {g.faites.length > 0 && (
        <div>
          <button type="button" onClick={() => setVoirFaites((v) => !v)} style={{ ...secondaryBtn, fontSize: 12.5, marginBottom: voirFaites ? 12 : 0 }}>
            {voirFaites ? "Masquer" : "Voir"} ce qui est fait · {g.faites.length}
          </button>
          {voirFaites && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {g.faites.map((a) => (
                <CarteActivite key={a.id} a={a} accent={undefined} lectureSeule={lectureSeule} coach={coach} onFait={p.basculerFait} onSupprimer={supprimer} onSupprimerSerie={supprimerSerie} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Accueil : les rappels à mettre en avant (en retard + aujourd'hui + ceux dont le rappel est ouvert).
export function CarteAgenda({ clientId, aller, lectureSeule }) {
  const p = usePlanning(clientId);
  if (lectureSeule) return null;
  const { rappels } = classer(p.activites);
  if (!rappels.length) return null;
  return (
    <button type="button" onClick={() => aller("planning")} style={{ all: "unset", cursor: "pointer", display: "block", marginBottom: 20 }}>
      <Carte accent="rgba(226,113,29,0.5)">
        <Libelle color={TOKENS.ember}>{rappels.length === 1 ? "1 activité à ne pas oublier" : `${rappels.length} activités à ne pas oublier`}</Libelle>
        {rappels.slice(0, 4).map((a) => (
          <div key={a.id} style={{ borderTop: "1px solid rgba(255,255,255,0.07)", padding: "7px 0", fontSize: 13.5 }}>
            <div style={{ color: TOKENS.paper, fontWeight: 600 }}>{a.titre}</div>
            <div style={{ color: a.date < aujourdhui() ? TOKENS.clayText : MUTED, fontSize: 12.5 }}>
              {libelleEcheance(a)}
              {a.heure ? ` · ${a.heure}` : ""}
            </div>
          </div>
        ))}
        <div style={{ fontSize: 13, color: TOKENS.ember, fontWeight: 700, marginTop: 8 }}>Voir mon agenda →</div>
      </Carte>
    </button>
  );
}
