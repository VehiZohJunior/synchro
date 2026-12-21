import { useState } from "react";
import { envoyerDemande } from "../../lib/demandesApi";
import { DOMAINES, OFFRE_LEADERSHIP } from "./contenu";

const CHOIX_DOMAINES = [...DOMAINES, OFFRE_LEADERSHIP];

const vide = { nom: "", entreprise: "", fonction: "", telephone: "", email: "", message: "", site_web: "" };

// Formulaire « Demander un diagnostic » du site public.
export function DemandeForm() {
  const [profil, setProfil] = useState("entreprise");
  const [champs, setChamps] = useState(vide);
  const [domaines, setDomaines] = useState([]);
  const [consentement, setConsentement] = useState(false);
  const [etat, setEtat] = useState("saisie"); // saisie | envoi | envoye
  const [erreur, setErreur] = useState("");

  const maj = (k) => (e) => setChamps((c) => ({ ...c, [k]: e.target.value }));
  const basculer = (key) => setDomaines((d) => (d.includes(key) ? d.filter((x) => x !== key) : [...d, key]));

  async function envoyer(e) {
    e.preventDefault();
    setErreur("");
    if (!champs.telephone.trim() && !champs.email.trim()) {
      setErreur("Laissez au moins un téléphone ou un email pour que nous puissions vous rappeler.");
      return;
    }
    if (!consentement) {
      setErreur("Merci de cocher la case pour accepter d'être recontacté.");
      return;
    }
    setEtat("envoi");
    try {
      await envoyerDemande({ ...champs, profil, domaines, consentement });
      setEtat("envoye");
    } catch (err) {
      setErreur(err.message);
      setEtat("saisie");
    }
  }

  if (etat === "envoye") {
    return (
      <div className="sv-form sv-merci" role="status">
        <div className="sv-merci-coche" aria-hidden="true">✓</div>
        <h3>Demande bien reçue.</h3>
        <p>
          Merci {champs.nom.split(" ")[0]}. Un consultant SYNCHRO vous recontacte pour convenir d'un premier échange.
          {profil === "solo" && " Votre démarche reste personnelle et confidentielle."}
        </p>
      </div>
    );
  }

  return (
    <form className="sv-form" onSubmit={envoyer} noValidate>
      <fieldset className="sv-profil">
        <legend>Vous êtes</legend>
        <label className={profil === "entreprise" ? "on" : ""}>
          <input type="radio" name="profil" value="entreprise" checked={profil === "entreprise"} onChange={() => setProfil("entreprise")} />
          Une entreprise
        </label>
        <label className={profil === "solo" ? "on solo" : "solo"}>
          <input type="radio" name="profil" value="solo" checked={profil === "solo"} onChange={() => setProfil("solo")} />
          Un entrepreneur, pour un suivi personnel
        </label>
      </fieldset>
      {profil === "solo" && (
        <p className="sv-note-solo">Suivi personnel et confidentiel : nous ne vous demandons pas le nom de votre entreprise.</p>
      )}

      <div className="sv-champs">
        <label>
          <span>Votre nom *</span>
          <input required maxLength={120} autoComplete="name" value={champs.nom} onChange={maj("nom")} />
        </label>
        {profil === "entreprise" && (
          <>
            <label>
              <span>Entreprise *</span>
              <input required maxLength={160} autoComplete="organization" value={champs.entreprise} onChange={maj("entreprise")} />
            </label>
            <label>
              <span>Votre fonction</span>
              <input maxLength={120} autoComplete="organization-title" placeholder="ex. Gérant, Directrice" value={champs.fonction} onChange={maj("fonction")} />
            </label>
          </>
        )}
        <label>
          <span>Téléphone / WhatsApp</span>
          <input type="tel" maxLength={40} autoComplete="tel" value={champs.telephone} onChange={maj("telephone")} />
        </label>
        <label>
          <span>Email</span>
          <input type="email" maxLength={200} autoComplete="email" value={champs.email} onChange={maj("email")} />
        </label>
      </div>

      <fieldset className="sv-domaines">
        <legend>Ce qui vous préoccupe (plusieurs choix possibles)</legend>
        <div>
          {CHOIX_DOMAINES.map((d) => (
            <label key={d.key} className={domaines.includes(d.key) ? "on" : ""}>
              <input type="checkbox" checked={domaines.includes(d.key)} onChange={() => basculer(d.key)} />
              {d.titre}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="sv-message">
        <span>Votre situation en quelques lignes</span>
        <textarea rows={4} maxLength={3000} value={champs.message} onChange={maj("message")} placeholder="Ce qui ne va pas, depuis quand, ce que vous avez déjà essayé…" />
      </label>

      {/* Piège à robots : invisible pour les personnes. */}
      <label className="sv-piege" aria-hidden="true">
        Site web
        <input tabIndex={-1} autoComplete="off" value={champs.site_web} onChange={maj("site_web")} />
      </label>

      <label className="sv-consent">
        <input type="checkbox" checked={consentement} onChange={(e) => setConsentement(e.target.checked)} />
        <span>
          J'accepte que SYNCHRO utilise ces informations uniquement pour me recontacter au sujet de cette demande.{" "}
          <a href="/confidentialite">Confidentialité</a>
        </span>
      </label>

      {erreur && <p className="sv-erreur" role="alert">{erreur}</p>}
      <button type="submit" className="sv-btn" disabled={etat === "envoi"}>
        {etat === "envoi" ? "Envoi…" : "Envoyer ma demande de diagnostic"}
      </button>
    </form>
  );
}
