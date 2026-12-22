// TOUR DE CONTRÔLE — CONSOLE DEV : veille technique et dépannage des comptes clients.
// Le tableau de bord d'un mécanicien : voyants (état du système), puis une fiche technique par client
// avec les interventions possibles. Aucune de ces informations n'est jamais visible d'un client.
import { useCallback, useEffect, useState } from "react";
import { TOKENS, primaryBtn, secondaryBtn } from "../../styles/tokens";
import { SectionHeader, EmptyState } from "../../components/Shared";
import { Carte, Libelle, Puce, Erreur, MUTED, champ, fmtJour, ProfilPuce } from "../../components/suivi/ui";
import {
  fetchEtatSysteme,
  fetchComptesClients,
  modifierCompte,
  supprimerCompte,
  mettreEnVeille,
  sortirDeVeille,
  deconnecterPartout,
  debloquerConnexion,
  reparerDossier,
} from "../../lib/tourApi";

const MONO = "'JetBrains Mono', monospace";
const ROUGE = TOKENS.clayText;
const VERT = TOKENS.sageText;

const dateHeure = (iso) =>
  iso ? new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

function Voyant({ etat, titre, valeur, detail }) {
  const couleur = etat === "ok" ? TOKENS.sage : etat === "alerte" ? TOKENS.clay : TOKENS.ember;
  return (
    <Carte>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: "50%", background: couleur, boxShadow: `0 0 10px ${couleur}` }} />
        <span style={{ fontSize: 11, color: MUTED, textTransform: "uppercase", letterSpacing: 0.5 }}>{titre}</span>
      </div>
      <div style={{ fontFamily: MONO, fontSize: 20, color: TOKENS.paper, marginTop: 8 }}>{valeur}</div>
      {detail && <div style={{ fontSize: 12, color: MUTED, marginTop: 4 }}>{detail}</div>}
    </Carte>
  );
}

function EtatSysteme() {
  const [etat, setEtat] = useState(null);
  const [erreur, setErreur] = useState("");
  const charger = useCallback(() => {
    setErreur("");
    fetchEtatSysteme()
      .then(setEtat)
      .catch((e) => setErreur(e.message));
  }, []);
  useEffect(() => {
    charger();
  }, [charger]);

  if (erreur) return <Erreur texte={erreur} />;
  if (!etat) return <div style={{ color: MUTED }}>Lecture des voyants…</div>;
  const { base, comptes, demandes, securite, migrations } = etat;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <div style={{ fontSize: 12.5, color: MUTED }}>
          Relevé du {dateHeure(etat.heure_serveur)} · version {etat.version}
        </div>
        <button onClick={charger} style={{ ...secondaryBtn, padding: "6px 14px", fontSize: 12 }}>
          Actualiser
        </button>
      </div>
      <div className="synchro-grid-4" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 14, marginBottom: 20 }}>
        <Voyant etat={base.ok ? (base.latence_ms > 800 ? "attention" : "ok") : "alerte"} titre="Base de données" valeur={base.ok ? "En marche" : "Panne"} detail={`Réponse en ${base.latence_ms} ms`} />
        <Voyant etat="ok" titre="Comptes clients" valeur={comptes.clients} detail={`${comptes.non_actives} non activé${comptes.non_actives > 1 ? "s" : ""} · ${comptes.en_veille} en veille`} />
        <Voyant etat="ok" titre="Connexions ouvertes" valeur={comptes.sessions_clients} detail={`clients · ${comptes.sessions_consultant} pour vous`} />
        <Voyant etat={securite.echecs_15_min >= 10 ? "alerte" : securite.echecs_15_min > 0 ? "attention" : "ok"} titre="Échecs de connexion" valeur={securite.echecs_15_min} detail="sur les 15 dernières minutes" />
      </div>

      <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, alignItems: "start" }}>
        <Carte>
          <Libelle>Blocages en cours (15 min)</Libelle>
          {securite.blocages.length === 0 ? (
            <div style={{ fontSize: 13, color: MUTED }}>Aucun. Tout est calme.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {securite.blocages.map((b) => (
                <div key={b.cle} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12.5 }}>
                  <span style={{ fontFamily: MONO, color: TOKENS.paper, overflow: "hidden", textOverflow: "ellipsis" }}>{b.cle}</span>
                  <span style={{ color: b.tentatives >= 5 ? ROUGE : MUTED, whiteSpace: "nowrap" }}>
                    {b.tentatives} essai{b.tentatives > 1 ? "s" : ""}
                    {b.tentatives >= 5 ? " · bloqué" : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div style={{ fontSize: 12, color: MUTED, marginTop: 10, lineHeight: 1.5 }}>Au-delà de 5 essais ratés, une adresse est bloquée 15 minutes. Pour libérer un client tout de suite : « Comptes clients » → « Débloquer ».</div>
        </Carte>
        <Carte>
          <Libelle>Demandes reçues par le site</Libelle>
          <div style={{ fontFamily: MONO, fontSize: 18, color: TOKENS.paper }}>{demandes.total}</div>
          <div style={{ fontSize: 12.5, color: MUTED, marginTop: 2 }}>dont {demandes.sept_jours} ces 7 derniers jours</div>
          <Libelle style={{ marginTop: 16 }}>Mises à jour de la base</Libelle>
          {migrations.length === 0 ? (
            <div style={{ fontSize: 12.5, color: MUTED }}>Liste indisponible.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              {migrations.map((m) => (
                <div key={m.name} style={{ fontFamily: MONO, fontSize: 11.5, color: MUTED }}>
                  <span style={{ color: VERT }}>✓</span> {m.name}
                </div>
              ))}
            </div>
          )}
        </Carte>
      </div>
    </div>
  );
}

function FicheTechnique({ c, onChange, onSupprime }) {
  const [ouvert, setOuvert] = useState(false);
  const [msg, setMsg] = useState("");
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [edition, setEdition] = useState(null); // { nom, email, telephone }
  const [motif, setMotif] = useState("");
  const [veilleOuverte, setVeilleOuverte] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [suppressionOuverte, setSuppressionOuverte] = useState(false);

  const agir = async (fn, texte) => {
    setErreur("");
    setMsg("");
    setOccupe(true);
    try {
      const r = await fn();
      setMsg(typeof texte === "function" ? texte(r) : texte);
      await onChange();
    } catch (e) {
      setErreur(e.message);
    } finally {
      setOccupe(false);
    }
  };

  const etatCompte = c.en_veille ? ["En veille", ROUGE] : !c.activated_at ? ["Non activé", TOKENS.ember] : ["Actif", VERT];
  const lienValable = c.lien_valable_jusqua && !c.activated_at;

  return (
    <Carte accent={c.en_veille ? "rgba(180,101,74,0.45)" : c.echecs_recents >= 5 ? "rgba(226,113,29,0.45)" : undefined}>
      <button onClick={() => setOuvert(!ouvert)} aria-expanded={ouvert} style={{ all: "unset", cursor: "pointer", display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, color: TOKENS.paper }}>{c.profil === "entreprise" && c.entreprise ? `${c.entreprise} · ${c.nom}` : c.nom}</div>
          <div style={{ fontFamily: MONO, fontSize: 12, color: MUTED, marginTop: 3 }}>{c.email}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <Puce color={etatCompte[1]}>{etatCompte[0]}</Puce>
          {c.echecs_recents > 0 && <Puce color={c.echecs_recents >= 5 ? ROUGE : TOKENS.ember}>{c.echecs_recents} échec{c.echecs_recents > 1 ? "s" : ""}</Puce>}
          <span style={{ color: MUTED, fontSize: 13 }}>{ouvert ? "▴" : "▾"}</span>
        </div>
      </button>

      {ouvert && (
        <div style={{ marginTop: 16, borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 16 }}>
          <Libelle>Diagnostic du compte</Libelle>
          <div className="synchro-grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 12, fontSize: 12.5, color: TOKENS.paper, marginBottom: 16 }}>
            <div>
              <div style={{ color: MUTED }}>Profil</div>
              <ProfilPuce profil={c.profil} />
            </div>
            <div>
              <div style={{ color: MUTED }}>Dossier créé</div>
              {fmtJour(c.created_at.slice(0, 10))}
            </div>
            <div>
              <div style={{ color: MUTED }}>Activation</div>
              {c.activated_at ? dateHeure(c.activated_at) : lienValable ? `Lien valable jusqu'au ${dateHeure(c.lien_valable_jusqua)}` : <span style={{ color: TOKENS.ember }}>Pas de lien valable</span>}
            </div>
            <div>
              <div style={{ color: MUTED }}>Dernière connexion</div>
              {c.derniere_connexion ? dateHeure(c.derniere_connexion) : "Jamais par mot de passe"}
            </div>
            <div>
              <div style={{ color: MUTED }}>Connexions ouvertes</div>
              {c.sessions_actives}
            </div>
            <div>
              <div style={{ color: MUTED }}>Contenu du dossier</div>
              {c.nb_actions} actions · {c.nb_seances} séances · {c.nb_diagnostics} diag. · {c.nb_indicateurs} repères
            </div>
          </div>
          {c.en_veille && (
            <div style={{ fontSize: 13, color: ROUGE, marginBottom: 14, lineHeight: 1.5 }}>
              En veille depuis le {dateHeure(c.veille_depuis)}
              {c.veille_motif ? ` — motif : ${c.veille_motif}` : ""}. Le client voit seulement : « Votre espace est momentanément suspendu. Contactez votre consultant SYNCHRO. »
            </div>
          )}

          <Libelle>Dépannage</Libelle>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
            <button disabled={occupe} onClick={() => agir(() => debloquerConnexion(c.id), "Connexions débloquées : le client peut réessayer tout de suite.")} style={secondaryBtn}>
              Débloquer les connexions
            </button>
            <button disabled={occupe} onClick={() => agir(() => deconnecterPartout(c.id), "Le client est déconnecté de tous ses appareils.")} style={secondaryBtn}>
              Déconnecter partout
            </button>
            <button disabled={occupe} onClick={() => agir(() => reparerDossier(c.id), (r) => `Réparation faite. ${r.corrections.join(" ")}`)} style={secondaryBtn}>
              Réparer le dossier
            </button>
          </div>
          <div style={{ fontSize: 12, color: MUTED, marginBottom: 16, lineHeight: 1.5 }}>
            Mot de passe oublié ou compte jamais activé : ouvrez son dossier dans l'Espace admin et envoyez-lui un nouveau lien d'accès.
          </div>

          <Libelle>Modifier le compte</Libelle>
          {edition ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                agir(async () => {
                  await modifierCompte(c.id, edition);
                  setEdition(null);
                }, "Compte modifié.");
              }}
              style={{ display: "grid", gap: 8, marginBottom: 16, maxWidth: 460 }}
            >
              <input value={edition.nom} onChange={(e) => setEdition({ ...edition, nom: e.target.value })} aria-label="Nom" placeholder="Nom" style={champ} />
              <input type="email" value={edition.email} onChange={(e) => setEdition({ ...edition, email: e.target.value })} aria-label="Email de connexion" placeholder="Email de connexion" style={champ} />
              <input value={edition.telephone} onChange={(e) => setEdition({ ...edition, telephone: e.target.value })} aria-label="Téléphone" placeholder="Téléphone" style={champ} />
              <div style={{ fontSize: 12, color: MUTED }}>Si vous changez l'email, le client devra se connecter avec la nouvelle adresse.</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="submit" disabled={occupe} style={primaryBtn(TOKENS.ember)}>
                  Enregistrer
                </button>
                <button type="button" onClick={() => setEdition(null)} style={secondaryBtn}>
                  Annuler
                </button>
              </div>
            </form>
          ) : (
            <button onClick={() => setEdition({ nom: c.nom, email: c.email, telephone: c.telephone || "" })} style={{ ...secondaryBtn, marginBottom: 16 }}>
              Modifier nom, email, téléphone
            </button>
          )}

          <Libelle>Mise en veille</Libelle>
          {c.en_veille ? (
            <button disabled={occupe} onClick={() => agir(() => sortirDeVeille(c.id), "Le client est sorti de veille : il peut de nouveau se connecter.")} style={{ ...primaryBtn(TOKENS.sage), marginBottom: 16 }}>
              Sortir de veille
            </button>
          ) : veilleOuverte ? (
            <div style={{ display: "grid", gap: 8, marginBottom: 16, maxWidth: 460 }}>
              <input value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Motif (pour vous seul, ex. impayé, pause demandée)" aria-label="Motif de la mise en veille" style={champ} />
              <div style={{ fontSize: 12, color: MUTED, lineHeight: 1.5 }}>Le client est déconnecté et ne peut plus entrer. Toutes ses données sont gardées. Vous pourrez le sortir de veille à tout moment.</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  disabled={occupe}
                  onClick={() =>
                    agir(async () => {
                      await mettreEnVeille(c.id, motif);
                      setVeilleOuverte(false);
                      setMotif("");
                    }, "Client mis en veille.")
                  }
                  style={primaryBtn(TOKENS.clay)}
                >
                  Mettre en veille
                </button>
                <button onClick={() => setVeilleOuverte(false)} style={secondaryBtn}>
                  Annuler
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setVeilleOuverte(true)} style={{ ...secondaryBtn, marginBottom: 16 }}>
              Mettre ce client en veille…
            </button>
          )}

          <Libelle color={ROUGE}>Zone dangereuse</Libelle>
          {suppressionOuverte ? (
            <div style={{ display: "grid", gap: 8, maxWidth: 460 }}>
              <div style={{ fontSize: 13, color: ROUGE, lineHeight: 1.5 }}>
                Suppression définitive : le compte, le plan d'action, les séances, les diagnostics, les résultats et le parcours de ce client seront effacés. Impossible de revenir en arrière. Pour une simple pause, préférez la mise en veille.
              </div>
              <label style={{ fontSize: 12.5, color: MUTED }}>
                Pour confirmer, retapez le nom exact : <strong style={{ color: TOKENS.paper }}>{c.nom}</strong>
                <input value={confirmation} onChange={(e) => setConfirmation(e.target.value)} style={{ ...champ, marginTop: 4 }} />
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  disabled={occupe || confirmation.trim() !== c.nom.trim()}
                  onClick={async () => {
                    setErreur("");
                    setOccupe(true);
                    try {
                      await supprimerCompte(c.id, confirmation);
                      onSupprime(c);
                    } catch (e) {
                      setErreur(e.message);
                      setOccupe(false);
                    }
                  }}
                  style={{ ...primaryBtn(TOKENS.clay), opacity: confirmation.trim() === c.nom.trim() ? 1 : 0.4 }}
                >
                  Supprimer définitivement
                </button>
                <button
                  onClick={() => {
                    setSuppressionOuverte(false);
                    setConfirmation("");
                  }}
                  style={secondaryBtn}
                >
                  Annuler
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setSuppressionOuverte(true)} style={{ ...secondaryBtn, color: ROUGE, borderColor: "rgba(180,101,74,0.5)" }}>
              Supprimer ce client…
            </button>
          )}

          <Erreur texte={erreur} />
          {msg && (
            <div role="status" style={{ fontSize: 13, color: VERT, marginTop: 12, lineHeight: 1.5 }}>
              {msg}
            </div>
          )}
        </div>
      )}
    </Carte>
  );
}

function ComptesClients({ onRosterChange }) {
  const [comptes, setComptes] = useState(null);
  const [erreur, setErreur] = useState("");
  const [annonce, setAnnonce] = useState("");
  const charger = useCallback(
    () =>
      fetchComptesClients()
        .then(setComptes)
        .catch((e) => setErreur(e.message)),
    []
  );
  useEffect(() => {
    charger();
  }, [charger]);

  if (erreur) return <Erreur texte={erreur} />;
  if (!comptes) return <div style={{ color: MUTED }}>Chargement des comptes…</div>;
  return (
    <div>
      {annonce && (
        <div role="status" style={{ fontSize: 13, color: VERT, marginBottom: 14 }}>
          {annonce}
        </div>
      )}
      {comptes.length === 0 && <EmptyState text="Aucun compte client pour le moment." />}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {comptes.map((c) => (
          <FicheTechnique
            key={c.id}
            c={c}
            onChange={async () => {
              await charger();
              onRosterChange?.();
            }}
            onSupprime={async (x) => {
              setAnnonce(`Le client ${x.nom} a été supprimé définitivement.`);
              await charger();
              onRosterChange?.();
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function ConsoleDev({ vue, onRosterChange }) {
  return (
    <div>
      {vue === "etat" ? (
        <>
          <SectionHeader eyebrow="Console dev" title="État du système" subtitle="Les voyants de SYNCHRO : base de données, comptes, connexions et sécurité." accent={TOKENS.ember} />
          <EtatSysteme />
        </>
      ) : (
        <>
          <SectionHeader eyebrow="Console dev" title="Comptes clients" subtitle="La fiche technique de chaque client : diagnostiquer, dépanner, modifier, mettre en veille ou supprimer." accent={TOKENS.ember} />
          <ComptesClients onRosterChange={onRosterChange} />
        </>
      )}
    </div>
  );
}
