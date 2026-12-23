import { useEffect, useState } from "react";
import { TOKENS, primaryBtn, secondaryBtn, ghostIconBtn } from "../../styles/tokens";
import { fetchCoachPrivateNote, upsertCoachPrivateNote, updateClient, inviteClient, fetchClients } from "../../lib/api";
import { useMessages } from "../../lib/messagesStore";
import { Conversation } from "../../components/messages/Conversation";
import { BoutonBilan } from "../../components/bilan/BilanProgres";
import { fetchActions, fetchSeances, fetchDiagnostics, fetchIndicateurs, fetchPoints } from "../../lib/dossiersApi";
import { InviteLinkBox } from "./InviteLinkBox";
import { waLink, smsLink, telLink, buildReminderMessage } from "../../lib/reminders";
import { Onglets, Carte, Libelle, Puce, ProfilPuce, ChoixDomaines, Erreur, champ, zone, MUTED, LIBELLE_DOMAINE, aujourdhui, fmtJour, fmtSeance } from "../../components/suivi/ui";
import { DossierDiagnostic } from "./dossier/DossierDiagnostic";
import { DossierPlan } from "./dossier/DossierPlan";
import { DossierSeances } from "./dossier/DossierSeances";
import { DossierResultats } from "./dossier/DossierResultats";
import { DossierModules } from "./dossier/DossierModules";
import { DossierPoints } from "./dossier/DossierPoints";
import { Comptabilite } from "../../components/compta/Comptabilite";
import { fetchModulesClient } from "../../lib/modulesApi";

// Modification de la fiche (identité, profil, domaines).
function FicheEdition({ client, onSaved, onCancel }) {
  const [f, setF] = useState({
    nom: client.nom,
    telephone: client.telephone || "",
    profil: client.profil,
    entreprise: client.entreprise || "",
    fonction: client.fonction || "",
    secteur: client.secteur || "",
    focus: client.focus || "",
    domaines: client.domaines || [],
    date_debut: client.date_debut || "",
  });
  const [erreur, setErreur] = useState("");
  const enregistrer = async () => {
    if (!f.nom.trim()) return setErreur("Le nom est obligatoire.");
    if (f.profil === "entreprise" && !f.entreprise.trim()) return setErreur("Indiquez le nom de l'entreprise.");
    try {
      onSaved(await updateClient(client.id, f));
    } catch (err) {
      setErreur(err.message);
    }
  };
  return (
    <Carte accent="rgba(226,113,29,0.35)">
      <Libelle>Modifier la fiche</Libelle>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        {["entreprise", "solo"].map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={f.profil === p}
            onClick={() => setF({ ...f, profil: p })}
            style={{ ...secondaryBtn, flex: 1, fontSize: 12.5, padding: "8px 0", borderColor: f.profil === p ? TOKENS.ember : "rgba(255,255,255,0.15)", color: f.profil === p ? TOKENS.ember : TOKENS.paper }}
          >
            {p === "entreprise" ? "Entreprise" : "Entrepreneur solo"}
          </button>
        ))}
      </div>
      <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
        <label style={{ fontSize: 12, color: MUTED }}>
          Nom et prénom
          <input value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} style={{ ...champ, marginTop: 4 }} />
        </label>
        <label style={{ fontSize: 12, color: MUTED }}>
          Téléphone (WhatsApp)
          <input value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} placeholder="+225…" style={{ ...champ, marginTop: 4 }} />
        </label>
        {f.profil === "entreprise" && (
          <>
            <label style={{ fontSize: 12, color: MUTED }}>
              Entreprise
              <input value={f.entreprise} onChange={(e) => setF({ ...f, entreprise: e.target.value })} style={{ ...champ, marginTop: 4 }} />
            </label>
            <label style={{ fontSize: 12, color: MUTED }}>
              Fonction du dirigeant
              <input value={f.fonction} onChange={(e) => setF({ ...f, fonction: e.target.value })} style={{ ...champ, marginTop: 4 }} />
            </label>
          </>
        )}
        <label style={{ fontSize: 12, color: MUTED }}>
          Secteur d'activité
          <input value={f.secteur} onChange={(e) => setF({ ...f, secteur: e.target.value })} style={{ ...champ, marginTop: 4 }} />
        </label>
        <label style={{ fontSize: 12, color: MUTED }}>
          Début de l'accompagnement
          <input type="date" value={f.date_debut} onChange={(e) => setF({ ...f, date_debut: e.target.value })} style={{ ...champ, marginTop: 4, colorScheme: "dark" }} />
        </label>
      </div>
      <label style={{ fontSize: 12, color: MUTED }}>
        Objectif principal
        <input value={f.focus} onChange={(e) => setF({ ...f, focus: e.target.value })} style={{ ...champ, marginTop: 4, marginBottom: 12 }} />
      </label>
      <div style={{ fontSize: 12, color: MUTED, marginBottom: 6 }}>Domaines travaillés</div>
      <ChoixDomaines valeur={f.domaines} onChange={(domaines) => setF({ ...f, domaines })} />
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
        <button onClick={enregistrer} style={primaryBtn()}>
          Enregistrer
        </button>
        <button onClick={onCancel} style={{ ...ghostIconBtn, fontSize: 13 }}>
          Annuler
        </button>
      </div>
    </Carte>
  );
}

function Repere({ titre, valeur, detail, onClick, alerte }) {
  return (
    <button
      onClick={onClick}
      style={{
        textAlign: "left",
        padding: 14,
        borderRadius: 12,
        background: TOKENS.cardDark,
        border: alerte ? "1px solid rgba(226,113,29,0.45)" : "1px solid rgba(255,255,255,0.06)",
        cursor: "pointer",
        fontFamily: "'Inter', sans-serif",
      }}
    >
      <div style={{ fontSize: 11, color: MUTED, textTransform: "uppercase", letterSpacing: 0.5, fontWeight: 700 }}>{titre}</div>
      <div style={{ fontSize: 15, color: TOKENS.paper, fontWeight: 700, marginTop: 6 }}>{valeur}</div>
      {detail && <div style={{ fontSize: 12, color: alerte ? TOKENS.ember : MUTED, marginTop: 4 }}>{detail}</div>}
    </button>
  );
}

function Synthese({ client, onUpdate, actions, seances, diagnostics, indicateurs, messagesNonLus, privateDraft, setPrivateDraft, onOuvrir }) {
  const [edition, setEdition] = useState(false);
  const [link, setLink] = useState(null);
  const [linkError, setLinkError] = useState("");
  const today = aujourdhui();
  const maintenant = new Date().toISOString().slice(0, 16);
  const prochaine = seances.filter((s) => s.statut === "prevue" && s.debut >= maintenant).sort((a, b) => a.debut.localeCompare(b.debut))[0];
  const aCloturer = seances.filter((s) => s.statut === "prevue" && s.debut < maintenant).length;
  const enRetard = actions.filter((a) => a.statut !== "fait" && a.echeance && a.echeance < today).length;
  const faites = actions.filter((a) => a.statut === "fait").length;
  const dernierDiag = [...diagnostics].sort((a, b) => a.date.localeCompare(b.date)).pop();

  const makeLink = async () => {
    setLinkError("");
    try {
      setLink(await inviteClient(client.id));
    } catch (err) {
      setLinkError(err.message || "Impossible de créer le lien.");
    }
  };
  const setStatut = async (statut) => onUpdate(await updateClient(client.id, { statut }));
  const statutBtn = (key, label, couleur) => (
    <button
      onClick={() => setStatut(key)}
      aria-pressed={client.statut === key}
      style={{ ...secondaryBtn, flex: 1, fontSize: 12, padding: "8px 0", color: client.statut === key ? couleur : MUTED, borderColor: client.statut === key ? couleur : "rgba(255,255,255,0.15)" }}
    >
      {label}
    </button>
  );

  return (
    <div>
      <div className="synchro-grid-4" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 12, marginBottom: 22 }}>
        <Repere titre="Prochaine séance" valeur={prochaine ? fmtSeance(prochaine.debut) : "Non planifiée"} detail={aCloturer ? `${aCloturer} séance${aCloturer > 1 ? "s" : ""} à clôturer` : null} alerte={aCloturer > 0} onClick={() => onOuvrir("seances")} />
        <Repere titre="Plan d'action" valeur={actions.length ? `${faites} sur ${actions.length} faites` : "Vide"} detail={enRetard ? `${enRetard} en retard` : null} alerte={enRetard > 0} onClick={() => onOuvrir("plan")} />
        <Repere titre="Diagnostic" valeur={dernierDiag ? fmtJour(dernierDiag.date) : "À faire"} detail={diagnostics.length > 1 ? `${diagnostics.length} points` : null} onClick={() => onOuvrir("diagnostic")} />
        <Repere titre="Indicateurs" valeur={indicateurs.length ? `${indicateurs.length} suivi${indicateurs.length > 1 ? "s" : ""}` : "Aucun"} onClick={() => onOuvrir("resultats")} />
      </div>

      <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 24, alignItems: "start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {edition ? (
            <FicheEdition
              client={client}
              onSaved={(upd) => {
                onUpdate(upd);
                setEdition(false);
              }}
              onCancel={() => setEdition(false)}
            />
          ) : (
            <Carte>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <Libelle>Fiche</Libelle>
                <button onClick={() => setEdition(true)} style={{ ...ghostIconBtn, fontSize: 12.5, color: TOKENS.ember }}>
                  Modifier
                </button>
              </div>
              <dl className="synchro-fiche" style={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: "8px 12px", margin: 0, fontSize: 13.5 }}>
                <dt style={{ color: MUTED }}>Profil</dt>
                <dd style={{ margin: 0 }}>
                  <ProfilPuce profil={client.profil} />
                </dd>
                {client.profil === "entreprise" && (
                  <>
                    <dt style={{ color: MUTED }}>Entreprise</dt>
                    <dd style={{ margin: 0, color: TOKENS.paper }}>{client.entreprise}</dd>
                    <dt style={{ color: MUTED }}>Dirigeant</dt>
                    <dd style={{ margin: 0, color: TOKENS.paper }}>
                      {client.nom}
                      {client.fonction ? `, ${client.fonction}` : ""}
                    </dd>
                  </>
                )}
                <dt style={{ color: MUTED }}>Secteur</dt>
                <dd style={{ margin: 0, color: TOKENS.paper }}>{client.secteur || "—"}</dd>
                <dt style={{ color: MUTED }}>Objectif principal</dt>
                <dd style={{ margin: 0, color: TOKENS.paper }}>{client.focus || "—"}</dd>
                <dt style={{ color: MUTED }}>Début</dt>
                <dd style={{ margin: 0, color: TOKENS.paper }}>{client.date_debut ? fmtJour(client.date_debut) : "—"}</dd>
                <dt style={{ color: MUTED }}>Email</dt>
                <dd style={{ margin: 0, color: TOKENS.paper, wordBreak: "break-all" }}>{client.email}</dd>
                <dt style={{ color: MUTED }}>Domaines</dt>
                <dd style={{ margin: 0 }}>{client.domaines?.length ? client.domaines.map((k) => <Puce key={k}>{LIBELLE_DOMAINE[k]}</Puce>) : <span style={{ color: MUTED }}>—</span>}</dd>
              </dl>
            </Carte>
          )}

          {messagesNonLus.length > 0 && (
            <button type="button" onClick={() => onOuvrir("messages")} style={{ all: "unset", cursor: "pointer", display: "block", padding: 14, borderRadius: 12, background: "rgba(226,113,29,0.08)", border: "1px solid rgba(226,113,29,0.25)" }}>
              <div style={{ fontSize: 11.5, color: TOKENS.ember, fontWeight: 700, textTransform: "uppercase", marginBottom: 6 }}>
                {messagesNonLus.length === 1 ? "1 message non lu du client" : `${messagesNonLus.length} messages non lus du client`}
              </div>
              <div style={{ fontSize: 13.5, color: TOKENS.paper, lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>« {messagesNonLus[messagesNonLus.length - 1].texte.slice(0, 280)} »</div>
              <div style={{ fontSize: 12.5, color: TOKENS.ember, fontWeight: 700, marginTop: 6 }}>Lire et répondre →</div>
            </button>
          )}

          <div style={{ padding: 16, borderRadius: 14, background: "rgba(180,101,74,0.08)", border: "1px solid rgba(180,101,74,0.25)" }}>
            <Libelle color={TOKENS.clayText}>Notes privées (jamais visibles par le client)</Libelle>
            <textarea
              aria-label="Notes privées"
              value={privateDraft}
              onChange={(e) => setPrivateDraft(e.target.value)}
              onBlur={() => upsertCoachPrivateNote(client.id, privateDraft)}
              rows={6}
              placeholder="Observations, hypothèses de travail, points de vigilance…"
              style={zone}
            />
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Carte>
            <Libelle>Accès à son espace</Libelle>
            <div style={{ fontSize: 13, color: client.activated_at ? TOKENS.sageText : TOKENS.ember, marginBottom: 10 }}>
              {client.activated_at ? "Espace activé." : "Pas encore activé : envoyez-lui son lien."}
            </div>
            <button onClick={makeLink} style={{ ...secondaryBtn, fontSize: 12.5, width: "100%" }}>
              {client.activated_at ? "Nouveau lien de mot de passe" : "Générer le lien d'activation"}
            </button>
            <Erreur texte={linkError} />
            {link && (
              <div style={{ marginTop: 12 }}>
                <InviteLinkBox client={client} link={link} onClose={() => setLink(null)} />
              </div>
            )}
          </Carte>

          <Carte>
            <Libelle>Suivi</Libelle>
            <div style={{ display: "flex", gap: 8 }}>
              {statutBtn("actif", "Actif", TOKENS.sageText)}
              {statutBtn("attention", "À relancer", TOKENS.clayText)}
              {statutBtn("pause", "En pause", TOKENS.paper)}
            </div>
          </Carte>

          <Carte>
            <Libelle>Contact rapide</Libelle>
            {client.telephone ? (
              <>
                <div style={{ fontSize: 13, color: TOKENS.paper, marginBottom: 10, fontFamily: "'JetBrains Mono', monospace" }}>{client.telephone}</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <a href={waLink(client.telephone, buildReminderMessage(client))} target="_blank" rel="noreferrer" style={{ ...secondaryBtn, flex: 1, textAlign: "center", textDecoration: "none", fontSize: 12, padding: "8px 0", color: TOKENS.sageText }}>
                    WhatsApp
                  </a>
                  <a href={smsLink(client.telephone, buildReminderMessage(client))} style={{ ...secondaryBtn, flex: 1, textAlign: "center", textDecoration: "none", fontSize: 12, padding: "8px 0" }}>
                    SMS
                  </a>
                  <a href={telLink(client.telephone)} style={{ ...secondaryBtn, flex: 1, textAlign: "center", textDecoration: "none", fontSize: 12, padding: "8px 0", color: TOKENS.ember }}>
                    Appeler
                  </a>
                </div>
              </>
            ) : (
              <div style={{ fontSize: 13, color: MUTED, lineHeight: 1.45 }}>Ajoutez son numéro dans la fiche pour l'appeler ou lui écrire sur WhatsApp en un clic.</div>
            )}
          </Carte>
        </div>
      </div>
    </div>
  );
}

export function CoachClientDetail({ clientId, client, onUpdate, onBack, ongletInitial }) {
  const [onglet, setOnglet] = useState(ongletInitial || "synthese");
  const [actions, setActions] = useState([]);
  const [seances, setSeances] = useState([]);
  const [diagnostics, setDiagnostics] = useState([]);
  const [indicateurs, setIndicateurs] = useState([]);
  const [modules, setModules] = useState([]);
  const [points, setPoints] = useState([]);
  const [semaine, setSemaine] = useState(null);
  const [privateDraft, setPrivateDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [erreur, setErreur] = useState("");
  const messages = useMessages(clientId, "coach", { actif: onglet === "messages" });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [a, s, d, i, mo, pn, pt] = await Promise.all([
          fetchActions(clientId),
          fetchSeances(clientId),
          fetchDiagnostics(clientId),
          fetchIndicateurs(clientId),
          fetchModulesClient(clientId),
          fetchCoachPrivateNote(clientId),
          fetchPoints(clientId),
        ]);
        if (!alive) return;
        setActions(a);
        setSeances(s);
        setDiagnostics(d);
        setIndicateurs(i);
        setModules(mo);
        setPoints(pt.points);
        setSemaine(pt.semaine);
        setPrivateDraft(pn?.note_privee || "");
      } catch (err) {
        if (alive) setErreur(err.message || "Impossible de charger le dossier.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [clientId]);

  // Après une séance planifiée ou clôturée, le serveur met à jour « prochaine / dernière séance » de la fiche.
  const rafraichirFiche = async () => {
    const rows = await fetchClients();
    const upd = rows.find((c) => c.id === clientId);
    if (upd) onUpdate(upd);
  };

  if (erreur) return <Erreur texte={erreur} />;
  if (loading || !client) return <div style={{ color: MUTED }}>Chargement du dossier…</div>;

  const today = aujourdhui();
  const retard = actions.filter((a) => a.statut !== "fait" && a.echeance && a.echeance < today).length;
  const onglets = [
    { key: "synthese", label: "Synthèse" },
    { key: "messages", label: "Messages", compte: messages.nonLus.length ? `${messages.nonLus.length} non lu${messages.nonLus.length > 1 ? "s" : ""}` : null },
    { key: "points", label: "Points de la semaine", compte: points.length || null },
    { key: "compta", label: "Comptabilité" },
    { key: "modules", label: "Modules", compte: modules.filter((x) => x.statut === "en_cours").length || null },
    { key: "diagnostic", label: "Diagnostic", compte: diagnostics.length || null },
    { key: "plan", label: "Plan d'action", compte: retard ? `${retard} en retard` : actions.length || null },
    { key: "seances", label: "Séances", compte: seances.length || null },
    { key: "resultats", label: "Résultats", compte: indicateurs.length || null },
  ];

  return (
    <div>
      <button onClick={onBack} style={{ ...ghostIconBtn, fontSize: 12.5, marginBottom: 14 }}>
        ← Tous les dossiers
      </button>
      <div style={{ marginBottom: 18 }}>
        <div style={{ marginBottom: 6 }}>
          <ProfilPuce profil={client.profil} />
          {client.statut === "attention" && (
            <Puce color={TOKENS.clayText} fond="rgba(180,101,74,0.15)">
              À relancer
            </Puce>
          )}
          {client.statut === "pause" && <Puce color={MUTED}>En pause</Puce>}
        </div>
        <h2 style={{ fontFamily: "'Fraunces', serif", fontSize: 30, fontWeight: 600, color: TOKENS.paper, margin: 0, lineHeight: 1.15 }}>{client.profil === "entreprise" ? client.entreprise : client.nom}</h2>
        <div style={{ fontSize: 13.5, color: MUTED, marginTop: 6 }}>
          {client.profil === "entreprise" ? `${client.nom}${client.fonction ? `, ${client.fonction}` : ""}` : client.secteur || "Accompagnement personnel"}
          {client.focus ? ` · ${client.focus}` : ""}
        </div>
        <BoutonBilan clientId={client.id} cote="coach" accent={TOKENS.ember} style={{ marginTop: 12 }} />
      </div>
      <Onglets items={onglets} actif={onglet} onChange={setOnglet} />
      {onglet === "synthese" && (
        <Synthese
          client={client}
          onUpdate={onUpdate}
          actions={actions}
          seances={seances}
          diagnostics={diagnostics}
          indicateurs={indicateurs}
          messagesNonLus={messages.nonLus}
          privateDraft={privateDraft}
          setPrivateDraft={setPrivateDraft}
          onOuvrir={setOnglet}
        />
      )}
      {onglet === "modules" && (
        <DossierModules
          client={client}
          modules={modules}
          setModules={setModules}
          actions={actions}
          setActions={setActions}
          diagnostics={diagnostics}
          setDiagnostics={setDiagnostics}
          indicateurs={indicateurs}
          setIndicateurs={setIndicateurs}
          onOuvrir={setOnglet}
        />
      )}
      {onglet === "messages" && <Conversation m={messages} moi="coach" accent={TOKENS.ember} client={client} />}
      {onglet === "points" && <DossierPoints client={client} points={points} setPoints={setPoints} semaine={semaine} />}
      {onglet === "compta" && <Comptabilite clientId={client.id} cote="coach" accent={TOKENS.ember} titre={false} />}
      {onglet === "diagnostic" && <DossierDiagnostic client={client} diagnostics={diagnostics} setDiagnostics={setDiagnostics} />}
      {onglet === "plan" && <DossierPlan client={client} actions={actions} setActions={setActions} />}
      {onglet === "seances" && <DossierSeances client={client} seances={seances} setSeances={setSeances} onClientChange={rafraichirFiche} />}
      {onglet === "resultats" && <DossierResultats client={client} indicateurs={indicateurs} setIndicateurs={setIndicateurs} />}
    </div>
  );
}
