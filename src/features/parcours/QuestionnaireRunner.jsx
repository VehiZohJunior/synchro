import { useCallback, useEffect, useRef, useState } from "react";
import { TOKENS, primaryBtn, secondaryBtn } from "../../styles/tokens";
import { ErrorNote } from "../../components/Shared";
import { demarrerPassation, repondre, calculerResultat } from "../../lib/parcoursApi";
import { Bar, Card, LinkBtn, seededOrder } from "./ui";

// Un questionnaire ou un quiz, une question par écran.
// Chaque réponse est enregistrée tout de suite : le client peut s'arrêter et reprendre plus tard.
export function QuestionnaireRunner({ inscriptionId, meta, titre, onBack, onChanged, onSeeResults }) {
  const isQuiz = meta.type === "quiz";
  const [data, setData] = useState(null);
  const [order, setOrder] = useState([]);
  const [pos, setPos] = useState(0);
  const [reponses, setReponses] = useState({});
  const [resultat, setResultat] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // On garde la fonction du parent dans une « boîte » pour ne pas relancer le chargement à chaque affichage.
  const onChangedRef = useRef(onChanged);
  useEffect(() => {
    onChangedRef.current = onChanged;
  });

  const finish = useCallback(
    async (passationId) => {
      setBusy(true);
      try {
        setResultat(await calculerResultat(passationId));
        onChangedRef.current?.();
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
    },
    []
  );

  const load = useCallback(
    async (refaire = false) => {
      setError("");
      setResultat(null);
      try {
        const d = await demarrerPassation(inscriptionId, meta.id, refaire);
        const ord = meta.melanger_questions ? seededOrder(d.questions.length, d.passation.id) : [...d.questions.keys()];
        setData(d);
        setOrder(ord);
        setReponses(d.reponses);
        if (d.passation.fin) {
          setResultat(d.resultat);
          setPos(ord.length);
        } else {
          const first = ord.findIndex((qi) => !d.reponses[d.questions[qi].id]);
          if (first === -1) {
            setPos(ord.length);
            finish(d.passation.id);
          } else {
            setPos(first);
          }
        }
      } catch (err) {
        setError(err.message);
      }
    },
    [inscriptionId, meta.id, meta.melanger_questions, finish]
  );

  useEffect(() => {
    load(false);
  }, [load]);

  if (!data) {
    return (
      <div>
        <LinkBtn onClick={onBack}>Retour</LinkBtn>
        <ErrorNote text={error} />
        {!error && <div style={{ color: "rgba(246,244,239,0.62)" }}>Chargement…</div>}
      </div>
    );
  }

  const total = order.length;
  const answeredCount = Object.keys(reponses).length;

  /* ----- Écran de fin ----- */
  if (pos >= total) {
    const bonnes = resultat?.scores?.bonnes;
    const messages = [...(meta.seuils?.messages || [])].sort((a, b) => b.min - a.min);
    const message = isQuiz && bonnes != null ? messages.find((m) => bonnes >= m.min)?.texte : null;
    return (
      <div>
        <LinkBtn onClick={onBack}>Retour au niveau</LinkBtn>
        <ErrorNote text={error} />
        <Card>
          {busy || !resultat ? (
            <div style={{ color: "rgba(246,244,239,0.6)" }}>Calcul de votre résultat…</div>
          ) : isQuiz ? (
            <>
              <h2 style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper, margin: "0 0 8px" }}>
                {bonnes} bonne{bonnes > 1 ? "s" : ""} réponse{bonnes > 1 ? "s" : ""} sur {resultat.scores.total}
              </h2>
              <p style={{ color: "rgba(246,244,239,0.8)", lineHeight: 1.6 }}>{message}</p>
            </>
          ) : (
            <>
              <h2 style={{ fontFamily: "'Fraunces', serif", color: TOKENS.paper, margin: "0 0 8px" }}>Questionnaire terminé</h2>
              <p style={{ color: "rgba(246,244,239,0.8)", lineHeight: 1.6 }}>Vos {total} réponses sont enregistrées. Votre profil est prêt.</p>
            </>
          )}
          <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
            {!isQuiz && (
              <button onClick={() => onSeeResults(meta.id)} style={primaryBtn(TOKENS.sage)}>
                Voir mon profil
              </button>
            )}
            <button onClick={onBack} style={isQuiz ? primaryBtn(TOKENS.sage) : secondaryBtn}>
              Revenir au niveau
            </button>
            <button onClick={() => load(true)} style={secondaryBtn}>
              {isQuiz ? "Refaire l'exercice" : "Recommencer le questionnaire"}
            </button>
          </div>
        </Card>
      </div>
    );
  }

  /* ----- Question en cours ----- */
  const question = data.questions[order[pos]];
  const rep = reponses[question.id];
  const options = isQuiz ? question.options : meta.echelle;
  const corrected = isQuiz && rep && rep.correcte !== undefined;

  const choose = async (valeur) => {
    if (busy || corrected) return;
    setBusy(true);
    setError("");
    try {
      const res = await repondre(data.passation.id, question.id, valeur);
      const next = { ...reponses, [question.id]: { valeur, ...(isQuiz ? { correcte: res.correcte, bonne_reponse: res.bonne_reponse, explication: res.explication } : {}) } };
      setReponses(next);
      if (!isQuiz) {
        if (pos + 1 < total) setPos(pos + 1);
        else {
          setPos(total);
          await finish(data.passation.id);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const nextQuiz = async () => {
    if (pos + 1 < total) setPos(pos + 1);
    else {
      setPos(total);
      await finish(data.passation.id);
    }
  };

  return (
    <div>
      <LinkBtn onClick={onBack}>Retour au niveau</LinkBtn>
      <ErrorNote text={error} />
      <div style={{ fontSize: 12, color: "rgba(246,244,239,0.62)", marginBottom: 6 }}>{titre}</div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: "rgba(246,244,239,0.6)", marginBottom: 8 }}>
        <span>
          {isQuiz ? "Situation" : "Affirmation"} {pos + 1} sur {total}
        </span>
        <span>
          {answeredCount} réponse{answeredCount > 1 ? "s" : ""}
        </span>
      </div>
      <Bar value={pos} total={total} />
      <p style={{ fontFamily: "'Fraunces', serif", fontSize: 21, lineHeight: 1.45, color: TOKENS.paper, margin: "22px 0" }}>{question.texte}</p>

      <div role="group" aria-label="Réponses" style={{ display: "flex", flexDirection: isQuiz ? "column" : "row", gap: 8, flexWrap: "wrap" }}>
        {options.map((o, i) => {
          const valeur = isQuiz ? i : o.valeur;
          const label = isQuiz ? o : o.libelle;
          const chosen = rep?.valeur === valeur;
          let border = "rgba(255,255,255,0.15)";
          let bg = "rgba(255,255,255,0.04)";
          if (corrected) {
            if (valeur === rep.bonne_reponse) {
              border = TOKENS.sage;
              bg = "rgba(107,143,113,0.22)";
            } else if (chosen) {
              border = TOKENS.clay;
              bg = "rgba(180,101,74,0.2)";
            }
          } else if (chosen) {
            border = TOKENS.ember;
            bg = "rgba(226,113,29,0.15)";
          }
          return (
            <button
              key={valeur}
              onClick={() => choose(valeur)}
              disabled={busy || corrected}
              aria-pressed={chosen}
              style={{
                flex: isQuiz ? undefined : "1 1 90px",
                padding: "13px 14px",
                borderRadius: 12,
                border: `1.5px solid ${border}`,
                background: bg,
                color: TOKENS.paper,
                cursor: busy || corrected ? "default" : "pointer",
                fontFamily: "'Inter'",
                fontSize: 14,
                textAlign: isQuiz ? "left" : "center",
                display: "flex",
                flexDirection: isQuiz ? "row" : "column",
                alignItems: "center",
                gap: isQuiz ? 0 : 4,
              }}
            >
              {!isQuiz && <b style={{ fontSize: 18 }}>{valeur}</b>}
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {corrected && (
        <Card style={{ marginTop: 16 }}>
          <b style={{ color: rep.correcte ? TOKENS.sage : TOKENS.clay }}>{rep.correcte ? "Exact." : "Pas tout à fait."}</b>{" "}
          <span style={{ color: "rgba(246,244,239,0.85)", lineHeight: 1.55 }}>{rep.explication}</span>
          <div style={{ marginTop: 14 }}>
            <button onClick={nextQuiz} style={primaryBtn(TOKENS.sage)}>
              {pos + 1 < total ? "Situation suivante" : "Voir mon score"}
            </button>
          </div>
        </Card>
      )}

      {!isQuiz && (
        <>
          <p style={{ color: "rgba(246,244,239,0.62)", fontSize: 12.5, marginTop: 16 }}>{meta.consigne}</p>
          <div style={{ marginTop: 14 }}>
            <button onClick={() => setPos(pos - 1)} disabled={pos === 0} style={{ ...secondaryBtn, opacity: pos === 0 ? 0.4 : 1 }}>
              Précédente
            </button>
          </div>
        </>
      )}
    </div>
  );
}
