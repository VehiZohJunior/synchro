import { useCallback, useEffect, useState } from "react";
import { TOKENS, inputStyle, primaryBtn, secondaryBtn } from "../../styles/tokens";
import { SectionHeader, EmptyState, ErrorNote } from "../../components/Shared";
import {
  fetchCohortes,
  createCohorte,
  updateCohorte,
  fetchApercuCohorte,
  fetchValidations,
  deciderValidation,
  fetchParcoursPublies,
} from "../../lib/parcoursApi";
import { Card, Bar, StatusPill, fmtDate } from "./ui";

/* ---------- Export Excel (CSV avec séparateur « ; » et accents corrects) ---------- */

function exportCsv(apercu) {
  const { niveaux, clients, questionnaires } = apercu;
  const styles = questionnaires["qa-styles"];
  const header = ["Nom", "Email", "Activités faites", "Activités au total", ...niveaux.map((n) => `Niveau ${n.numero}`), "Styles dominants", "Attestation"];
  const rows = clients.map((c) => {
    const dom = styles && c.resultats["qa-styles"] ? c.resultats["qa-styles"].dominants.map((k) => styles.dimensions.find((d) => d.cle === k)?.nom || k).join(" + ") : "";
    const label = { validee: "Validé", en_attente: "En attente", a_reprendre: "À reprendre" };
    return [
      c.nom_affiche,
      c.client_email,
      c.activites_faites,
      c.activites_total,
      ...c.validations.map((v) => label[v.statut] || "—"),
      dom,
      c.attestation || "",
    ];
  });
  // Un texte saisi par un client ne doit jamais être exécuté comme formule par Excel (= + - @).
  const esc = (v) => {
    let t = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return `"${t.replace(/"/g, '""')}"`;
  };
  const csv = [header, ...rows].map((r) => r.map(esc).join(";")).join("\r\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `cohorte-${apercu.cohorte.nom.replace(/[^\w-]+/g, "_")}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- Cohortes ---------- */

function CohorteCard({ c, onOpen, onRenamed }) {
  const [copied, setCopied] = useState("");
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState(c.code_acces);
  const [error, setError] = useState("");
  const site = window.location.origin;
  const message = `Bonjour ! Pour commencer votre parcours de leadership : connectez-vous à votre espace SYNCHRO (${site}), ouvrez l'onglet « Mon parcours » et saisissez le code ${c.code_acces}.`;

  const copy = async (text, what) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setError("Copie impossible : sélectionnez le texte à la main.");
    }
  };

  const saveCode = async () => {
    setError("");
    try {
      await updateCohorte(c.id, { code_acces: code });
      setEditing(false);
      onRenamed();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Card>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div>
          <h3 style={{ margin: 0, fontFamily: "'Fraunces', serif", color: TOKENS.paper, fontSize: 19 }}>{c.nom}</h3>
          <div style={{ fontSize: 12.5, color: "rgba(246,244,239,0.62)", marginTop: 3 }}>
            {c.parcours_titre} · {c.nb_inscrits} inscrit{c.nb_inscrits > 1 ? "s" : ""}
          </div>
        </div>
        <button onClick={() => onOpen(c)} style={primaryBtn(TOKENS.ember)}>
          Ouvrir le tableau
        </button>
      </div>
      <ErrorNote text={error} />
      <div style={{ marginTop: 14, padding: 12, borderRadius: 10, background: "rgba(255,255,255,0.04)", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ fontSize: 12, color: "rgba(246,244,239,0.62)" }}>Code à donner aux clients :</span>
        {editing ? (
          <>
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={20} style={{ ...inputStyle, flex: "0 1 180px", fontFamily: "'JetBrains Mono', monospace" }} />
            <button onClick={saveCode} style={primaryBtn(TOKENS.sage)}>
              Enregistrer
            </button>
            <button
              onClick={() => {
                setEditing(false);
                setCode(c.code_acces);
              }}
              style={secondaryBtn}
            >
              Annuler
            </button>
          </>
        ) : (
          <>
            <b style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 18, letterSpacing: 2, color: TOKENS.ember }}>{c.code_acces}</b>
            <button onClick={() => copy(c.code_acces, "code")} style={{ ...secondaryBtn, padding: "7px 12px", fontSize: 12 }}>
              {copied === "code" ? "Copié ✓" : "Copier le code"}
            </button>
            <button onClick={() => copy(message, "msg")} style={{ ...secondaryBtn, padding: "7px 12px", fontSize: 12 }}>
              {copied === "msg" ? "Copié ✓" : "Copier le message"}
            </button>
            <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" style={{ ...secondaryBtn, padding: "7px 12px", fontSize: 12, textDecoration: "none" }}>
              Envoyer par WhatsApp
            </a>
            <button onClick={() => setEditing(true)} style={{ ...secondaryBtn, padding: "7px 12px", fontSize: 12 }}>
              Changer le code
            </button>
          </>
        )}
      </div>
    </Card>
  );
}

function NewCohorte({ onCreated }) {
  const [parcours, setParcours] = useState([]);
  const [nom, setNom] = useState("");
  const [parcoursId, setParcoursId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchParcoursPublies().then((p) => {
      setParcours(p);
      if (p[0]) setParcoursId(p[0].id);
    });
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await createCohorte({ nom: nom.trim(), parcours_id: parcoursId });
      setNom("");
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ marginBottom: 18 }}>
      <form onSubmit={submit} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input value={nom} onChange={(e) => setNom(e.target.value)} required maxLength={100} placeholder="Nom de la cohorte (ex. Promo Abidjan octobre)" style={{ ...inputStyle, flex: "1 1 260px" }} aria-label="Nom de la cohorte" />
        {parcours.length > 1 && (
          <select value={parcoursId} onChange={(e) => setParcoursId(e.target.value)} style={{ ...inputStyle, flex: "0 1 220px" }} aria-label="Parcours">
            {parcours.map((p) => (
              <option key={p.id} value={p.id}>
                {p.titre}
              </option>
            ))}
          </select>
        )}
        <button type="submit" disabled={busy || !parcoursId} style={{ ...primaryBtn(TOKENS.ember), opacity: busy ? 0.6 : 1 }}>
          Créer la cohorte
        </button>
      </form>
      <ErrorNote text={error} />
    </Card>
  );
}

/* ---------- Tableau d'une cohorte ---------- */

function CohorteBoard({ cohorte, onBack }) {
  const [apercu, setApercu] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchApercuCohorte(cohorte.id)
      .then(setApercu)
      .catch((e) => setError(e.message));
  }, [cohorte.id]);

  if (error) return <ErrorNote text={error} />;
  if (!apercu) return <div style={{ color: "rgba(246,244,239,0.62)" }}>Chargement…</div>;

  const styles = apercu.questionnaires["qa-styles"];
  const repartition = styles
    ? styles.dimensions
        .map((d) => ({ ...d, n: apercu.profil_cohorte["qa-styles"]?.[d.cle] || 0 }))
        .sort((a, b) => b.n - a.n)
    : [];
  const maxN = Math.max(1, ...repartition.map((r) => r.n));
  const nbQ = apercu.clients.filter((c) => c.resultats["qa-styles"]).length;

  return (
    <div>
      <button onClick={onBack} style={{ background: "none", border: "none", color: "rgba(246,244,239,0.6)", cursor: "pointer", fontSize: 13, textDecoration: "underline", padding: 0, marginBottom: 14 }}>
        ← Retour aux cohortes
      </button>
      <SectionHeader eyebrow="Cohorte" title={apercu.cohorte.nom} subtitle={`${apercu.clients.length} client${apercu.clients.length > 1 ? "s" : ""} inscrit${apercu.clients.length > 1 ? "s" : ""}. Vous voyez la progression et les résultats, jamais les réflexions personnelles (journal).`} />

      {styles && (
        <Card style={{ marginBottom: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
            <b style={{ color: TOKENS.paper, fontFamily: "'Fraunces', serif" }}>Profil de la cohorte : styles dominants</b>
            <span style={{ fontSize: 12.5, color: "rgba(246,244,239,0.62)" }}>{nbQ} questionnaire{nbQ > 1 ? "s" : ""} terminé{nbQ > 1 ? "s" : ""}</span>
          </div>
          {nbQ === 0 ? (
            <div style={{ color: "rgba(246,244,239,0.62)", fontSize: 13.5 }}>Aucun client n'a encore terminé le questionnaire des styles.</div>
          ) : (
            repartition.map((r) => (
              <div key={r.cle} style={{ display: "grid", gridTemplateColumns: "150px 1fr 30px", gap: 10, alignItems: "center", padding: "4px 0", fontSize: 13.5, color: TOKENS.paper }}>
                <span>{r.nom}</span>
                <Bar value={r.n} total={maxN} color={TOKENS.ember} />
                <b style={{ textAlign: "right" }}>{r.n}</b>
              </div>
            ))
          )}
        </Card>
      )}

      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
          <b style={{ color: TOKENS.paper, fontFamily: "'Fraunces', serif" }}>Clients</b>
          <button onClick={() => exportCsv(apercu)} disabled={!apercu.clients.length} style={{ ...secondaryBtn, padding: "8px 14px", fontSize: 12.5, opacity: apercu.clients.length ? 1 : 0.4 }}>
            Exporter pour Excel
          </button>
        </div>
        {apercu.clients.length === 0 ? (
          <EmptyState text="Personne n'a encore rejoint cette cohorte. Donnez-leur le code depuis la liste des cohortes." />
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5, color: TOKENS.paper }}>
              <thead>
                <tr style={{ textAlign: "left", color: "rgba(246,244,239,0.62)", fontSize: 11.5, textTransform: "uppercase", letterSpacing: 0.6 }}>
                  <th style={{ padding: "8px 10px" }}>Client</th>
                  <th style={{ padding: "8px 10px", minWidth: 120 }}>Progression</th>
                  {apercu.niveaux.map((n) => (
                    <th key={n.id} style={{ padding: "8px 10px" }}>
                      Niv. {n.numero}
                    </th>
                  ))}
                  <th style={{ padding: "8px 10px" }}>Styles dominants</th>
                  <th style={{ padding: "8px 10px" }}>Attestation</th>
                </tr>
              </thead>
              <tbody>
                {apercu.clients.map((c) => {
                  const r = c.resultats["qa-styles"];
                  const dom = r ? r.dominants.map((k) => styles?.dimensions.find((d) => d.cle === k)?.nom || k).join(", ") : "—";
                  return (
                    <tr key={c.inscription_id} style={{ borderTop: "1px solid rgba(255,255,255,0.07)" }}>
                      <td style={{ padding: "10px" }}>
                        <b>{c.nom_affiche}</b>
                        <div style={{ fontSize: 12, color: "rgba(246,244,239,0.62)" }}>{c.client_email}</div>
                      </td>
                      <td style={{ padding: "10px" }}>
                        <Bar value={c.activites_faites} total={c.activites_total} />
                        <div style={{ fontSize: 11.5, color: "rgba(246,244,239,0.62)", marginTop: 3 }}>
                          {c.activites_faites} / {c.activites_total}
                        </div>
                      </td>
                      {c.validations.map((v) => (
                        <td key={v.niveau_id} style={{ padding: "10px" }}>
                          {v.statut ? <StatusPill statut={v.statut} /> : <span style={{ color: "rgba(246,244,239,0.62)" }}>—</span>}
                        </td>
                      ))}
                      <td style={{ padding: "10px" }}>{dom || "Équilibré"}</td>
                      <td style={{ padding: "10px", fontFamily: "'JetBrains Mono', monospace", fontSize: 12.5 }}>{c.attestation || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

/* ---------- File de validation ---------- */

function ValidationRow({ v, onDone }) {
  const [refusing, setRefusing] = useState(false);
  const [commentaire, setCommentaire] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const decide = async (valider) => {
    setError("");
    if (!valider && !commentaire.trim()) {
      setError("Un refus doit être accompagné d'un commentaire pour aider le client.");
      return;
    }
    setBusy(true);
    try {
      await deciderValidation(v.id, valider, commentaire.trim() || undefined);
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Card>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div>
          <b style={{ color: TOKENS.paper, fontSize: 15.5 }}>{v.nom_affiche}</b>
          <div style={{ fontSize: 13, color: "rgba(246,244,239,0.6)", marginTop: 3 }}>
            Niveau {v.niveau_numero} · {v.niveau_titre}
          </div>
          <div style={{ fontSize: 12, color: "rgba(246,244,239,0.62)", marginTop: 2 }}>
            {v.cohorte_nom} · soumis le {fmtDate(v.soumise_le)}
          </div>
        </div>
        {!refusing && (
          <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
            <button onClick={() => decide(true)} disabled={busy} style={primaryBtn(TOKENS.sage)}>
              Valider le niveau
            </button>
            <button onClick={() => setRefusing(true)} disabled={busy} style={secondaryBtn}>
              À reprendre…
            </button>
          </div>
        )}
      </div>
      {refusing && (
        <div style={{ marginTop: 12 }}>
          <textarea
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Dites au client ce qu'il doit reprendre ou approfondir…"
            aria-label="Commentaire pour le client"
            style={{ ...inputStyle, width: "100%", boxSizing: "border-box", resize: "vertical" }}
          />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button onClick={() => decide(false)} disabled={busy} style={primaryBtn(TOKENS.clay)}>
              Renvoyer au client
            </button>
            <button onClick={() => setRefusing(false)} style={secondaryBtn}>
              Annuler
            </button>
          </div>
        </div>
      )}
      <ErrorNote text={error} />
    </Card>
  );
}

function Validations({ onChanged }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetchValidations("en_attente")
      .then(setList)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <ErrorNote text={error} />;
  if (!list) return <div style={{ color: "rgba(246,244,239,0.62)" }}>Chargement…</div>;
  if (!list.length) return <EmptyState text="Aucune demande en attente. Les niveaux soumis par vos clients apparaîtront ici." />;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {list.map((v) => (
        <ValidationRow
          key={v.id}
          v={v}
          onDone={() => {
            load();
            onChanged();
          }}
        />
      ))}
    </div>
  );
}

/* ---------- Conteneur ---------- */

export function CoachParcours() {
  const [section, setSection] = useState("cohortes");
  const [cohortes, setCohortes] = useState(null);
  const [open, setOpen] = useState(null);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setCohortes(await fetchCohortes());
      setPending((await fetchValidations("en_attente")).length);
    } catch (err) {
      setError(err.message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const tab = (key, label, badge) => (
    <button
      key={key}
      role="tab"
      aria-selected={section === key}
      onClick={() => {
        setSection(key);
        setOpen(null);
      }}
      style={{
        padding: "9px 16px",
        borderRadius: 20,
        border: `1px solid ${section === key ? TOKENS.ember : "rgba(255,255,255,0.15)"}`,
        background: section === key ? "rgba(226,113,29,0.15)" : "transparent",
        color: TOKENS.paper,
        fontWeight: 600,
        fontSize: 13,
        cursor: "pointer",
      }}
    >
      {label}
      {badge > 0 && <span style={{ marginLeft: 8, padding: "1px 7px", borderRadius: 10, background: TOKENS.ember, color: TOKENS.ink, fontSize: 11.5, fontWeight: 800 }}>{badge}</span>}
    </button>
  );

  if (open) return <CohorteBoard cohorte={open} onBack={() => setOpen(null)} />;

  return (
    <div>
      <SectionHeader eyebrow="Accompagnement" title="Parcours de leadership" subtitle="Créez une cohorte, donnez son code à vos clients, puis validez leurs niveaux." />
      <div role="tablist" style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {tab("cohortes", "Cohortes", 0)}
        {tab("validations", "À valider", pending)}
      </div>
      <ErrorNote text={error} />
      {section === "cohortes" && (
        <>
          <NewCohorte onCreated={load} />
          {!cohortes ? (
            <div style={{ color: "rgba(246,244,239,0.62)" }}>Chargement…</div>
          ) : cohortes.length === 0 ? (
            <EmptyState text="Aucune cohorte pour l'instant. Créez-en une ci-dessus pour obtenir un code." />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {cohortes.map((c) => (
                <CohorteCard key={c.id} c={c} onOpen={setOpen} onRenamed={load} />
              ))}
            </div>
          )}
        </>
      )}
      {section === "validations" && <Validations onChanged={load} />}
    </div>
  );
}
