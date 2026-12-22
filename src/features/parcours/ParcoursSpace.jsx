import { useCallback, useEffect, useState } from "react";
import { TOKENS, primaryBtn, secondaryBtn } from "../../styles/tokens";
import { SectionHeader, EmptyState, ErrorNote } from "../../components/Shared";
import {
  fetchMesInscriptions,
  fetchEtat,
  fetchFiches,
  fetchJournal,
  saveJournal,
  marquerFait,
  soumettreNiveau,
} from "../../lib/parcoursApi";
import { Card, Kind, Bar, StatusPill, LinkBtn, fmtDate } from "./ui";
import { JoinCohort } from "./JoinCohort";
import { QuestionnaireRunner } from "./QuestionnaireRunner";
import { Results, indexFiches } from "./Results";
import { StylesLibrary } from "./StylesLibrary";

const KIND_LABEL = { lecture: "Lecture", questionnaire: "Questionnaire", quiz: "Mise en situation", reflexion: "Réflexion personnelle" };

const TABS = [
  ["parcours", "Mon parcours"],
  ["resultats", "Mes résultats"],
  ["styles", "Les styles"],
  ["badges", "Badges"],
];

function levelProgress(niveau) {
  const req = niveau.activites.filter((a) => a.obligatoire);
  return { done: req.filter((a) => a.fait).length, total: req.length };
}

/* ---------- Écran « Mon parcours » ---------- */

function Home({ etat, onOpenLevel }) {
  const all = etat.niveaux.flatMap((n) => n.activites);
  const totalDone = all.filter((a) => a.fait).length;
  const approved = etat.niveaux.filter((n) => n.validation?.statut === "validee").length;
  return (
    <div>
      <SectionHeader
        eyebrow={etat.inscription.cohorte_nom}
        title="Votre parcours de leadership"
        subtitle={`${totalDone} activité${totalDone > 1 ? "s" : ""} sur ${all.length} · ${approved} niveau${approved > 1 ? "x" : ""} validé${approved > 1 ? "s" : ""} sur ${etat.niveaux.length}`}
        accent={TOKENS.sage}
      />
      <ol aria-label="Les niveaux du parcours" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
        {etat.niveaux.map((n) => {
          const p = levelProgress(n);
          const st = n.validation?.statut;
          return (
            <li key={n.id} style={{ display: "flex", gap: 14, alignItems: "stretch" }}>
              <span
                aria-hidden="true"
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  flexShrink: 0,
                  marginTop: 14,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                  background: st === "validee" ? TOKENS.sage : "transparent",
                  color: st === "validee" ? TOKENS.ink : TOKENS.paper,
                  border: `2px solid ${st === "validee" ? TOKENS.sage : st === "en_attente" ? TOKENS.ember : "rgba(255,255,255,0.25)"}`,
                }}
              >
                {st === "validee" ? "★" : n.numero}
              </span>
              <button
                onClick={() => onOpenLevel(n.id)}
                style={{ flex: 1, textAlign: "left", cursor: "pointer", padding: 16, borderRadius: 14, background: TOKENS.cardDark, border: "1px solid rgba(255,255,255,0.06)", color: TOKENS.paper }}
              >
                <Kind>Niveau {n.numero}</Kind>
                <h3 style={{ fontFamily: "'Fraunces', serif", fontSize: 19, margin: "3px 0 4px" }}>{n.titre}</h3>
                <p style={{ margin: "0 0 10px", color: "rgba(246,244,239,0.62)", fontSize: 13 }}>{n.sous_titre}</p>
                <Bar value={p.done} total={p.total} />
                <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12.5, color: "rgba(246,244,239,0.62)" }}>
                    {p.done} sur {p.total} activités
                  </span>
                  <StatusPill statut={st} />
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ---------- Écran d'un niveau ---------- */

function Level({ niveau, readOnly, onBack, onOpenActivity, onSubmit, busy }) {
  const p = levelProgress(niveau);
  const v = niveau.validation;
  const st = v?.statut;
  const canSubmit = !readOnly && p.done === p.total && st !== "en_attente" && st !== "validee";
  const reste = p.total - p.done;
  return (
    <div>
      <LinkBtn onClick={onBack}>Retour au parcours</LinkBtn>
      <Kind>Niveau {niveau.numero}</Kind>
      <h1 style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper, fontSize: 26, margin: "4px 0 6px" }}>{niveau.titre}</h1>
      <p style={{ color: "rgba(246,244,239,0.6)", margin: "0 0 10px" }}>{niveau.sous_titre}</p>
      <StatusPill statut={st} />
      {v?.commentaire && (
        <Card style={{ marginTop: 14, borderColor: st === "a_reprendre" ? TOKENS.clay : "rgba(255,255,255,0.06)" }}>
          <b style={{ color: TOKENS.paper }}>Commentaire du consultant :</b> <span style={{ color: "rgba(246,244,239,0.85)" }}>{v.commentaire}</span>
        </Card>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, margin: "18px 0" }}>
        {niveau.activites.map((a) => (
          <button
            key={a.id}
            onClick={() => onOpenActivity(a.id)}
            style={{ display: "flex", gap: 14, alignItems: "center", textAlign: "left", cursor: "pointer", padding: "13px 16px", borderRadius: 12, background: TOKENS.cardDark, border: "1px solid rgba(255,255,255,0.06)", color: TOKENS.paper }}
          >
            <span
              aria-hidden="true"
              style={{ width: 24, height: 24, borderRadius: 7, flexShrink: 0, border: `2px solid ${a.fait ? TOKENS.sage : "rgba(255,255,255,0.3)"}`, background: a.fait ? TOKENS.sage : "transparent", color: TOKENS.ink, display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 14 }}
            >
              {a.fait ? "✓" : ""}
            </span>
            <span style={{ flex: 1 }}>
              <span style={{ fontSize: 11.5, color: TOKENS.sageText, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.8 }}>
                {KIND_LABEL[a.type]}
                {a.info ? ` · ${a.info}` : ""}
              </span>
              <br />
              <b style={{ fontSize: 14.5 }}>{a.titre}</b>
              <span style={{ position: "absolute", left: -9999 }}>{a.fait ? "terminée" : "à faire"}</span>
            </span>
          </button>
        ))}
      </div>
      <Card>
        <h3 style={{ margin: "0 0 6px", fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>Valider le niveau</h3>
        <p style={{ margin: "0 0 12px", color: "rgba(246,244,239,0.65)", fontSize: 13.5, lineHeight: 1.5 }}>
          {st === "en_attente"
            ? "Votre demande est chez votre consultant. Vous verrez sa décision ici."
            : st === "validee"
              ? "Ce niveau est validé : votre badge est dans l'onglet Badges."
              : reste > 0
                ? `Terminez les ${reste} activité${reste > 1 ? "s" : ""} restante${reste > 1 ? "s" : ""} pour soumettre ce niveau à votre consultant.`
                : "Toutes les activités sont faites : soumettez le niveau à votre consultant."}
        </p>
        {!readOnly && (
          <button onClick={onSubmit} disabled={!canSubmit || busy} style={{ ...primaryBtn(TOKENS.sage), opacity: canSubmit && !busy ? 1 : 0.4 }}>
            Soumettre le niveau {niveau.numero}
          </button>
        )}
      </Card>
    </div>
  );
}

/* ---------- Une activité (lecture ou réflexion) ---------- */

function Activity({ activite, niveau, readOnly, journal, onBack, onDone, busy }) {
  const champs = activite.contenu?.champs || [];
  const [values, setValues] = useState(journal || {});
  const [saved, setSaved] = useState(false);
  const back = <LinkBtn onClick={onBack}>Retour au niveau {niveau.numero}</LinkBtn>;

  if (activite.type === "lecture") {
    return (
      <div>
        {back}
        <h1 style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper, fontSize: 26, marginTop: 0 }}>{activite.titre}</h1>
        {(activite.contenu?.paragraphes || []).map((t, i) => (
          <p key={i} style={{ color: "rgba(246,244,239,0.87)", lineHeight: 1.7, fontSize: 15.5 }}>
            {t}
          </p>
        ))}
        {!readOnly && (
          <button onClick={() => onDone(null)} disabled={busy} style={primaryBtn(TOKENS.sage)}>
            {activite.fait ? "Lu, revenir au niveau" : "J'ai lu ce contenu"}
          </button>
        )}
      </div>
    );
  }

  // réflexion
  return (
    <div>
      {back}
      <h1 style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper, fontSize: 26, marginTop: 0 }}>{activite.titre}</h1>
      <p style={{ color: "rgba(246,244,239,0.6)", fontSize: 13.5 }}>
        Vos réponses restent privées : votre consultant voit seulement que l'activité est faite, jamais ce que vous écrivez.
      </p>
      {readOnly ? (
        <EmptyState text="Les réflexions du client sont privées : vous ne pouvez pas les consulter." />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onDone(values).then(() => setSaved(true));
          }}
          style={{ display: "flex", flexDirection: "column", gap: 14 }}
        >
          {champs.map((c, i) => (
            <label key={i} style={{ fontSize: 14, color: TOKENS.paper, fontWeight: 600 }}>
              {c}
              <textarea
                value={values[`f${i}`] || ""}
                onChange={(e) => {
                  setSaved(false);
                  setValues((v) => ({ ...v, [`f${i}`]: e.target.value }));
                }}
                maxLength={1200}
                rows={4}
                style={{ display: "block", width: "100%", marginTop: 6, padding: "11px 14px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.04)", color: TOKENS.paper, fontFamily: "'Inter'", fontSize: 14, resize: "vertical", boxSizing: "border-box" }}
              />
            </label>
          ))}
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <button type="submit" disabled={busy} style={primaryBtn(TOKENS.sage)}>
              Enregistrer ma réflexion
            </button>
            {saved && <span style={{ color: TOKENS.sageText, fontSize: 13 }}>Enregistré ✓</span>}
          </div>
        </form>
      )}
    </div>
  );
}

/* ---------- Badges ---------- */

function Badges({ etat }) {
  const all = etat.niveaux.every((n) => n.validation?.statut === "validee");
  return (
    <div>
      <SectionHeader eyebrow="Jalons" title="Badges et attestation" accent={TOKENS.sage} />
      <Card>
        <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
          {etat.niveaux.map((n) => {
            const ok = n.validation?.statut === "validee";
            return (
              <div key={n.id} style={{ width: 130, textAlign: "center", opacity: ok ? 1 : 0.45 }}>
                <div style={{ width: 64, height: 64, margin: "0 auto 8px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 700, background: ok ? TOKENS.sage : "transparent", color: ok ? TOKENS.ink : TOKENS.paper, border: `2px solid ${ok ? TOKENS.sage : "rgba(255,255,255,0.3)"}` }}>
                  {ok ? "★" : n.numero}
                </div>
                <div style={{ fontSize: 13, color: TOKENS.paper, fontWeight: 600 }}>{n.titre}</div>
                <div style={{ fontSize: 12, color: "rgba(246,244,239,0.62)" }}>{ok ? "Validé" : "À obtenir"}</div>
              </div>
            );
          })}
        </div>
      </Card>
      <div style={{ marginTop: 16 }}>
        {all && etat.attestation ? (
          <Card style={{ textAlign: "center", padding: 28, border: `1px solid ${TOKENS.sage}` }}>
            <Kind>Attestation de compétences</Kind>
            <h2 style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper, fontSize: 28, margin: "8px 0" }}>{etat.inscription.nom_affiche}</h2>
            <p style={{ color: "rgba(246,244,239,0.8)", lineHeight: 1.6 }}>
              a validé les {etat.niveaux.length} niveaux du parcours
              <br />
              <b>{etat.parcours.titre}</b>
            </p>
            <p style={{ color: "rgba(246,244,239,0.62)", fontSize: 12.5 }}>
              Délivrée le {fmtDate(etat.attestation.delivree_le)} · Code de vérification {etat.attestation.code_verification}
            </p>
            <a
              href={`/verifier/${etat.attestation.code_verification}`}
              target="_blank"
              rel="noreferrer"
              style={{ ...primaryBtn(TOKENS.sage), display: "inline-block", textDecoration: "none", marginTop: 8 }}
            >
              Voir et télécharger mon attestation (PDF)
            </a>
          </Card>
        ) : (
          <p style={{ color: "rgba(246,244,239,0.62)" }}>Votre attestation apparaîtra ici quand les {etat.niveaux.length} niveaux seront validés par votre consultant.</p>
        )}
      </div>
    </div>
  );
}

/* ---------- Conteneur ---------- */

// clientId : le client concerné. readOnly : aperçu du coach (il voit, il ne répond pas à la place du client).
export function ParcoursSpace({ clientId, clientNom, readOnly, startTab = "parcours" }) {
  const [inscriptions, setInscriptions] = useState(null);
  const [etat, setEtat] = useState(null);
  const [fiches, setFiches] = useState(null);
  const [journal, setJournal] = useState({});
  const [tab, setTab] = useState(startTab);
  const [view, setView] = useState({ name: "home" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setError("");
    try {
      const list = await fetchMesInscriptions(readOnly ? clientId : undefined);
      setInscriptions(list);
      if (list.length) {
        const [e, f] = await Promise.all([fetchEtat(list[0].id), fetchFiches()]);
        setEtat(e);
        setFiches(f);
        if (!readOnly) {
          const j = await fetchJournal(list[0].id);
          setJournal(Object.fromEntries(j.map((x) => [x.activite_id, x.contenu])));
        }
      }
    } catch (err) {
      setError(err.message);
      setInscriptions((x) => x || []);
    }
  }, [readOnly, clientId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const reloadEtat = useCallback(async () => {
    if (inscriptions?.length) setEtat(await fetchEtat(inscriptions[0].id));
  }, [inscriptions]);

  if (!inscriptions) return <div style={{ color: "rgba(246,244,239,0.62)" }}>Chargement du parcours…</div>;

  if (!inscriptions.length) {
    if (readOnly) {
      return (
        <div>
          <ErrorNote text={error} />
          <SectionHeader eyebrow="Parcours" title="Pas encore de parcours" subtitle="Ce client n'a pas encore rejoint de cohorte. Donnez-lui le code de votre cohorte (menu Cohortes)." accent={TOKENS.sage} />
        </div>
      );
    }
    return (
      <>
        <ErrorNote text={error} />
        <JoinCohort defaultName={clientNom} onJoined={loadAll} />
      </>
    );
  }
  if (!etat || !fiches) return <div style={{ color: "rgba(246,244,239,0.62)" }}>Chargement du parcours…</div>;

  const insId = inscriptions[0].id;
  const fichesIndex = indexFiches(fiches);
  const niveau = view.levelId ? etat.niveaux.find((n) => n.id === view.levelId) : null;
  const activite = view.actId && niveau ? niveau.activites.find((a) => a.id === view.actId) : null;

  const run = async (fn) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      await reloadEtat();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const goTab = (t) => {
    setTab(t);
    setView({ name: "home" });
    window.scrollTo({ top: 0 });
  };

  let content;
  if (tab === "parcours") {
    if (view.name === "run" && activite) {
      content = (
        <QuestionnaireRunner
          key={activite.id}
          inscriptionId={insId}
          meta={etat.questionnaires[activite.questionnaire_id]}
          titre={activite.titre}
          onBack={() => setView({ name: "level", levelId: niveau.id })}
          onChanged={reloadEtat}
          onSeeResults={(qid) => {
            setTab("resultats");
            setView({ name: "home", qid });
          }}
        />
      );
    } else if (view.name === "act" && activite) {
      content = (
        <Activity
          key={activite.id}
          activite={activite}
          niveau={niveau}
          readOnly={readOnly}
          journal={journal[activite.id]}
          busy={busy}
          onBack={() => setView({ name: "level", levelId: niveau.id })}
          onDone={async (values) => {
            const ok = await run(async () => {
              if (values) {
                await saveJournal(insId, activite.id, values);
                setJournal((j) => ({ ...j, [activite.id]: values }));
              }
              await marquerFait(insId, activite.id);
            });
            if (ok && !values) setView({ name: "level", levelId: niveau.id });
          }}
        />
      );
    } else if (view.name === "level" && niveau) {
      content = (
        <Level
          niveau={niveau}
          readOnly={readOnly}
          busy={busy}
          onBack={() => setView({ name: "home" })}
          onOpenActivity={(id) => {
            const a = niveau.activites.find((x) => x.id === id);
            if (a.type === "questionnaire" || a.type === "quiz") {
              if (readOnly) {
                setTab("resultats");
                setView({ name: "home", qid: a.questionnaire_id });
              } else setView({ name: "run", levelId: niveau.id, actId: id });
            } else setView({ name: "act", levelId: niveau.id, actId: id });
          }}
          onSubmit={() => run(() => soumettreNiveau(insId, niveau.id))}
        />
      );
    } else {
      content = <Home etat={etat} onOpenLevel={(id) => setView({ name: "level", levelId: id })} />;
    }
  } else if (tab === "resultats") {
    content = (
      <Results
        key={view.qid || "r"}
        etat={etat}
        fiches={fichesIndex}
        initialQid={view.qid}
        readOnly={readOnly}
        onStart={() => {
          setTab("parcours");
          setView({ name: "run", levelId: "niv-l1", actId: "act-l1q" });
        }}
      />
    );
  } else if (tab === "styles") {
    content = <StylesLibrary familles={fiches} />;
  } else {
    content = <Badges etat={etat} />;
  }

  return (
    <div>
      <div role="tablist" style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 22 }}>
        {TABS.map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => goTab(k)}
            style={{
              padding: "9px 16px",
              borderRadius: 20,
              border: `1px solid ${tab === k ? TOKENS.sage : "rgba(255,255,255,0.15)"}`,
              background: tab === k ? "rgba(107,143,113,0.2)" : "transparent",
              color: TOKENS.paper,
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <ErrorNote text={error} />
      {readOnly && (
        <div style={{ ...secondaryBtn, display: "block", marginBottom: 16, fontSize: 12.5, color: "rgba(246,244,239,0.6)", cursor: "default" }}>
          Aperçu en lecture seule : vous voyez le parcours de votre client, mais pas ses réflexions personnelles, et vous ne pouvez pas répondre à sa place.
        </div>
      )}
      {content}
    </div>
  );
}
