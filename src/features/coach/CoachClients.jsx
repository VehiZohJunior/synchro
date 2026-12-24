import { useState } from "react";
import { TOKENS, primaryBtn, secondaryBtn, ghostIconBtn } from "../../styles/tokens";
import { SectionHeader, EmptyState } from "../../components/Shared";
import { addClient, inviteClient, accepterClient, supprimerClient } from "../../lib/api";
import { CoachClientDetail } from "./CoachClientDetail";
import { InviteLinkBox } from "./InviteLinkBox";
import { Carte, Libelle, Puce, ProfilPuce, ChoixDomaines, Erreur, champ, MUTED, LIBELLE_DOMAINE, aujourdhui } from "../../components/suivi/ui";

const statusColor = { actif: TOKENS.sage, attention: TOKENS.clay, pause: "rgba(246,244,239,0.4)" };
const FILTRES = [
  { key: "tous", label: "Tous" },
  { key: "entreprise", label: "Entreprises" },
  { key: "solo", label: "Entrepreneurs solo" },
  { key: "attention", label: "À relancer" },
];

const ficheVide = (b = {}) => ({
  profil: b.profil || "entreprise",
  nom: b.nom || "",
  email: b.email || "",
  telephone: b.telephone || "",
  entreprise: b.entreprise || "",
  fonction: b.fonction || "",
  secteur: "",
  focus: "",
  domaines: (b.domaines || []).filter((k) => LIBELLE_DOMAINE[k]),
  date_debut: aujourdhui(),
  demande_id: b.id || null,
});

// Formulaire « Nouveau dossier » ; `brouillon` = une demande reçue par le site (pré-remplissage).
function NouveauDossier({ brouillon, onCree, onFermer }) {
  const [f, setF] = useState(() => ficheVide(brouillon || {}));
  const [erreur, setErreur] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch) => setF((prev) => ({ ...prev, ...patch }));

  const creer = async (e) => {
    e.preventDefault();
    if (!f.nom.trim()) return setErreur("Le nom est obligatoire.");
    if (f.profil === "entreprise" && !f.entreprise.trim()) return setErreur("Indiquez le nom de l'entreprise.");
    if (!f.email.trim()) return setErreur("L'email est obligatoire : c'est avec lui que le client se connectera à son espace.");
    setErreur("");
    setBusy(true);
    try {
      const fiche = { ...f, nom: f.nom.trim(), email: f.email.trim(), entreprise: f.entreprise.trim() };
      if (!fiche.demande_id) delete fiche.demande_id;
      const created = await addClient(null, fiche);
      const link = await inviteClient(created.id);
      onCree(created, link);
    } catch (err) {
      setErreur(err.message || "Impossible de créer le dossier.");
      setBusy(false);
    }
  };

  return (
    <Carte style={{ marginBottom: 24 }} accent="rgba(226,113,29,0.35)">
      <form onSubmit={creer}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
          <Libelle>{brouillon ? `Nouveau dossier à partir de la demande de ${brouillon.nom}` : "Nouveau dossier"}</Libelle>
          <button type="button" onClick={onFermer} style={{ ...ghostIconBtn, fontSize: 13 }}>
            Fermer
          </button>
        </div>
        <div role="radiogroup" aria-label="Profil" style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          {[
            ["entreprise", "Entreprise", "Le dirigeant suit l'accompagnement de son entreprise."],
            ["solo", "Entrepreneur solo", "Suivi personnel, sans mêler son entreprise."],
          ].map(([k, titre, texte]) => {
            const on = f.profil === k;
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set({ profil: k })}
                style={{
                  flex: 1,
                  textAlign: "left",
                  padding: "12px 14px",
                  borderRadius: 12,
                  border: on ? `1px solid ${TOKENS.ember}` : "1px solid rgba(255,255,255,0.14)",
                  background: on ? "rgba(226,113,29,0.1)" : "transparent",
                  cursor: "pointer",
                  fontFamily: "'Inter', sans-serif",
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 14, color: on ? TOKENS.ember : TOKENS.paper }}>{titre}</div>
                <div style={{ fontSize: 12, color: MUTED, marginTop: 3, lineHeight: 1.4 }}>{texte}</div>
              </button>
            );
          })}
        </div>
        <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
          {f.profil === "entreprise" && (
            <>
              <label style={{ fontSize: 12, color: MUTED }}>
                Nom de l'entreprise *
                <input value={f.entreprise} onChange={(e) => set({ entreprise: e.target.value })} style={{ ...champ, marginTop: 4 }} />
              </label>
              <label style={{ fontSize: 12, color: MUTED }}>
                Secteur d'activité
                <input value={f.secteur} onChange={(e) => set({ secteur: e.target.value })} placeholder="Commerce, BTP, restauration…" style={{ ...champ, marginTop: 4 }} />
              </label>
            </>
          )}
          <label style={{ fontSize: 12, color: MUTED }}>
            {f.profil === "entreprise" ? "Nom du dirigeant *" : "Nom et prénom *"}
            <input value={f.nom} onChange={(e) => set({ nom: e.target.value })} style={{ ...champ, marginTop: 4 }} />
          </label>
          {f.profil === "entreprise" ? (
            <label style={{ fontSize: 12, color: MUTED }}>
              Fonction
              <input value={f.fonction} onChange={(e) => set({ fonction: e.target.value })} placeholder="Gérant, directeur…" style={{ ...champ, marginTop: 4 }} />
            </label>
          ) : (
            <label style={{ fontSize: 12, color: MUTED }}>
              Activité (facultatif)
              <input value={f.secteur} onChange={(e) => set({ secteur: e.target.value })} placeholder="Ce qu'il ou elle fait" style={{ ...champ, marginTop: 4 }} />
            </label>
          )}
          <label style={{ fontSize: 12, color: MUTED }}>
            Email * (pour se connecter)
            <input type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} style={{ ...champ, marginTop: 4 }} />
          </label>
          <label style={{ fontSize: 12, color: MUTED }}>
            Téléphone (WhatsApp)
            <input value={f.telephone} onChange={(e) => set({ telephone: e.target.value })} placeholder="+225…" style={{ ...champ, marginTop: 4 }} />
          </label>
          <label style={{ fontSize: 12, color: MUTED }}>
            Objectif principal
            <input value={f.focus} onChange={(e) => set({ focus: e.target.value })} placeholder="Ex : remettre les comptes en ordre" style={{ ...champ, marginTop: 4 }} />
          </label>
          <label style={{ fontSize: 12, color: MUTED }}>
            Début de l'accompagnement
            <input type="date" value={f.date_debut} onChange={(e) => set({ date_debut: e.target.value })} style={{ ...champ, marginTop: 4, colorScheme: "dark" }} />
          </label>
        </div>
        <div style={{ fontSize: 12, color: MUTED, margin: "6px 0" }}>Domaines à travailler</div>
        <ChoixDomaines valeur={f.domaines} onChange={(domaines) => set({ domaines })} />
        {brouillon?.message && (
          <div style={{ marginTop: 12, fontSize: 12.5, color: MUTED, lineHeight: 1.5, borderLeft: `2px solid ${TOKENS.ember}`, paddingLeft: 10 }}>
            Message de la demande : {brouillon.message}
          </div>
        )}
        <Erreur texte={erreur} />
        <button type="submit" disabled={busy} style={{ ...primaryBtn(), marginTop: 14, opacity: busy ? 0.6 : 1 }}>
          {busy ? "…" : "Créer le dossier et le lien d'accès"}
        </button>
      </form>
    </Carte>
  );
}

// Panneau « Nouveaux clients en attente » : chaque client qui s'est inscrit lui-même attend votre
// accord. Vous l'acceptez (son espace s'ouvre) ou vous le supprimez.
function ClientsEnAttente({ clients, setRoster }) {
  const [busy, setBusy] = useState(null); // id en cours
  const [erreur, setErreur] = useState("");
  if (!clients.length) return null;

  const accepter = async (c) => {
    setBusy(c.id);
    setErreur("");
    try {
      const maj = await accepterClient(c.id);
      setRoster((prev) => prev.map((x) => (x.id === c.id ? maj : x)));
    } catch (e) {
      setErreur(e.message || "Action impossible.");
    } finally {
      setBusy(null);
    }
  };
  const supprimer = async (c) => {
    if (!window.confirm(`Supprimer la demande de ${c.nom} ? Son inscription sera effacée.`)) return;
    setBusy(c.id);
    setErreur("");
    try {
      await supprimerClient(c.id);
      setRoster((prev) => prev.filter((x) => x.id !== c.id));
    } catch (e) {
      setErreur(e.message || "Action impossible.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Carte style={{ marginBottom: 20 }} accent="rgba(226,113,29,0.45)">
      <Libelle color={TOKENS.ember}>
        {clients.length} {clients.length > 1 ? "nouveaux clients en attente" : "nouveau client en attente"}
      </Libelle>
      <Erreur texte={erreur} />
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {clients.map((c) => (
          <div key={c.id} style={{ padding: "12px 14px", borderRadius: 12, background: "rgba(226,113,29,0.06)", border: "1px solid rgba(226,113,29,0.22)" }}>
            <div style={{ fontWeight: 700, fontSize: 14.5, color: TOKENS.paper }}>
              {c.profil === "entreprise" && c.entreprise ? c.entreprise : c.nom}
              {c.profil === "entreprise" && c.entreprise && <span style={{ fontWeight: 500, color: MUTED, fontSize: 13 }}> · {c.nom}</span>}
            </div>
            <div style={{ fontSize: 12, color: MUTED, marginTop: 5 }}>
              <ProfilPuce profil={c.profil} />
              {(c.domaines || []).map((k) => (
                <Puce key={k}>{LIBELLE_DOMAINE[k]}</Puce>
              ))}
            </div>
            <div style={{ fontSize: 12.5, color: MUTED, marginTop: 8, lineHeight: 1.6 }}>
              {c.email && <div>✉ {c.email}</div>}
              {c.telephone && <div>☎ {c.telephone}</div>}
              {c.secteur && <div>Secteur : {c.secteur}</div>}
              {c.focus && <div>Objectif : {c.focus}</div>}
              {c.inscription_message && (
                <div style={{ marginTop: 6, borderLeft: `2px solid ${TOKENS.ember}`, paddingLeft: 10, color: TOKENS.paper }}>« {c.inscription_message} »</div>
              )}
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
              <button disabled={busy === c.id} onClick={() => accepter(c)} style={{ ...primaryBtn(TOKENS.sage), padding: "8px 16px", fontSize: 13, opacity: busy === c.id ? 0.6 : 1 }}>
                {busy === c.id ? "…" : "Accepter"}
              </button>
              <button disabled={busy === c.id} onClick={() => supprimer(c)} style={{ ...secondaryBtn, padding: "8px 16px", fontSize: 13, borderColor: "rgba(180,101,74,0.5)", color: TOKENS.clayText }}>
                Supprimer
              </button>
            </div>
          </div>
        ))}
      </div>
    </Carte>
  );
}

export function CoachClients({ roster, setRoster, loading, brouillon, onBrouillonTraite, ouvrir }) {
  const [selectedId, setSelectedId] = useState(ouvrir?.id || null);
  const [formOuvert, setFormOuvert] = useState(false);
  const [newLink, setNewLink] = useState(null); // { client, link }
  const [filtre, setFiltre] = useState("tous");
  const [recherche, setRecherche] = useState("");
  const formVisible = formOuvert || !!brouillon;

  const fermerForm = () => {
    setFormOuvert(false);
    onBrouillonTraite?.();
  };

  if (selectedId) {
    const onClientUpdate = (patch) => setRoster((prev) => prev.map((c) => (c.id === selectedId ? { ...c, ...patch } : c)));
    return <CoachClientDetail ongletInitial={selectedId === ouvrir?.id ? ouvrir?.onglet : undefined} clientId={selectedId} client={roster.find((c) => c.id === selectedId)} onUpdate={onClientUpdate} onBack={() => setSelectedId(null)} />;
  }

  // Les clients qui viennent de s'inscrire eux-mêmes attendent votre accord : ils ne sont pas encore
  // des dossiers ouverts, on les présente à part, en haut.
  const enAttente = roster.filter((c) => c.validation === "en_attente");
  const actifs = roster.filter((c) => c.validation !== "en_attente");
  const q = recherche.trim().toLowerCase();
  const liste = actifs
    .filter((c) => (filtre === "tous" ? true : filtre === "attention" ? c.statut === "attention" : c.profil === filtre))
    .filter((c) => !q || [c.nom, c.entreprise, c.secteur, c.focus].some((v) => (v || "").toLowerCase().includes(q)));
  const compte = (k) => (k === "tous" ? actifs.length : k === "attention" ? actifs.filter((c) => c.statut === "attention").length : actifs.filter((c) => c.profil === k).length);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
        <SectionHeader eyebrow="Cabinet" title="Dossiers clients" subtitle="Une entreprise (suivie par son dirigeant) ou un entrepreneur solo : chaque dossier réunit diagnostic, plan d'action, séances et résultats." />
        {!formVisible && (
          <button onClick={() => setFormOuvert(true)} style={primaryBtn()}>
            + Nouveau dossier
          </button>
        )}
      </div>

      <ClientsEnAttente clients={enAttente} setRoster={setRoster} />

      {newLink && <InviteLinkBox client={newLink.client} link={newLink.link} onClose={() => setNewLink(null)} />}
      {formVisible && (
        <NouveauDossier
          key={brouillon?.id || "vide"}
          brouillon={brouillon}
          onFermer={fermerForm}
          onCree={(created, link) => {
            setRoster((prev) => [...prev, created]);
            setNewLink({ client: created, link });
            fermerForm();
          }}
        />
      )}

      {roster.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
          {FILTRES.map((fi) => (
            <button
              key={fi.key}
              onClick={() => setFiltre(fi.key)}
              aria-pressed={filtre === fi.key}
              style={{ ...secondaryBtn, padding: "7px 13px", fontSize: 12.5, borderColor: filtre === fi.key ? TOKENS.ember : "rgba(255,255,255,0.15)", color: filtre === fi.key ? TOKENS.ember : TOKENS.paper }}
            >
              {fi.label} · {compte(fi.key)}
            </button>
          ))}
          <input aria-label="Rechercher un dossier" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher…" style={{ ...champ, width: 200, marginLeft: "auto", padding: "8px 12px" }} />
        </div>
      )}

      {loading ? (
        <div style={{ color: MUTED, fontSize: 13.5 }}>Chargement…</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {roster.length === 0 && <EmptyState text="Aucun dossier pour le moment. Créez-en un, ou ouvrez une demande reçue par le site et cliquez sur « Créer le dossier »." />}
          {roster.length > 0 && liste.length === 0 && <EmptyState text="Aucun dossier ne correspond." />}
          {liste.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", borderRadius: 12, background: TOKENS.cardDark, border: "1px solid rgba(255,255,255,0.06)", cursor: "pointer", textAlign: "left", fontFamily: "'Inter', sans-serif" }}
            >
              <div title={c.statut} style={{ width: 8, height: 8, borderRadius: "50%", background: statusColor[c.statut], flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14.5, color: TOKENS.paper }}>
                  {c.profil === "entreprise" ? c.entreprise : c.nom}
                  {c.profil === "entreprise" && <span style={{ fontWeight: 500, color: MUTED, fontSize: 13 }}> · {c.nom}</span>}
                </div>
                <div style={{ fontSize: 12, color: MUTED, marginTop: 4 }}>
                  <ProfilPuce profil={c.profil} />
                  {(c.domaines || []).slice(0, 3).map((k) => (
                    <Puce key={k}>{LIBELLE_DOMAINE[k]}</Puce>
                  ))}
                  {(c.domaines || []).length > 3 && <Puce color={MUTED}>+{c.domaines.length - 3}</Puce>}
                  {!c.activated_at && <span style={{ color: TOKENS.ember }}>en attente d'activation</span>}
                </div>
              </div>
              <div className="synchro-hide-mobile" style={{ fontSize: 12, color: MUTED, textAlign: "right", minWidth: 150 }}>
                {c.prochaine_seance && c.prochaine_seance !== "Non planifiée" ? (
                  <>
                    Prochaine séance
                    <br />
                    <span style={{ color: TOKENS.paper }}>{c.prochaine_seance}</span>
                  </>
                ) : (
                  "Aucune séance prévue"
                )}
              </div>
              <span style={{ fontSize: 16, color: MUTED }}>→</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
