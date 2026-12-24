import { useState } from "react";
import { signupClient } from "../../lib/auth";
import { DOMAINES } from "../site/contenu";
import { MessageErreur } from "./PorteDouble";

// Les domaines proposés à l'inscription (ceux du site, plus le Leadership).
const DOMAINES_INSCRIPTION = [...DOMAINES, { key: "leadership", titre: "Leadership" }];

const CSS_INSC = `
.insc { --ink:#1C2321; --paper:#F6F4EF; --ember:#E2711D; --ember-fonce:#A34A0B; --sage:#4A6B50; --gris:#4B5552;
  background:var(--paper); color:var(--ink); border-radius:22px; padding:36px clamp(22px,4vw,48px);
  font-family:'Inter',sans-serif; line-height:1.55; box-shadow:0 24px 60px rgba(0,0,0,0.35); max-width:680px; margin:0 auto; }
.insc *, .insc *::before, .insc *::after { box-sizing:border-box; }
.insc h1 { font-family:'Fraunces',serif; font-weight:600; font-size:clamp(25px,3vw,31px); margin:0 0 6px; }
.insc-sous { color:var(--gris); font-size:14px; margin:0 0 22px; }
.insc-form { display:flex; flex-direction:column; gap:15px; }
.insc-champ { display:flex; flex-direction:column; gap:6px; font-size:12.5px; font-weight:600; color:var(--gris); }
.insc-champ input, .insc-champ textarea { padding:12px 14px; border-radius:10px; border:1px solid rgba(28,35,33,0.2);
  background:#fff; color:var(--ink); font:400 14.5px 'Inter',sans-serif; outline:none; transition:border-color .2s, box-shadow .2s; width:100%; }
.insc-champ textarea { resize:vertical; min-height:72px; line-height:1.5; }
.insc-champ input:focus, .insc-champ textarea:focus { border-color:var(--ember); box-shadow:0 0 0 3px rgba(226,113,29,0.22); }
.insc-deux { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
.insc-profil { display:flex; gap:10px; }
.insc-profil button { flex:1; text-align:left; padding:12px 14px; border-radius:12px; border:1px solid rgba(28,35,33,0.2);
  background:#fff; cursor:pointer; font-family:'Inter',sans-serif; }
.insc-profil button[aria-pressed="true"] { border-color:var(--ember); background:rgba(226,113,29,0.08); }
.insc-profil b { display:block; font-size:14px; color:var(--ink); }
.insc-profil span { font-size:12px; color:var(--gris); }
.insc-pastilles { display:flex; flex-wrap:wrap; gap:8px; }
.insc-pastilles button { padding:7px 12px; border-radius:999px; border:1px solid rgba(28,35,33,0.2); background:#fff;
  color:var(--ink); font:600 12.5px 'Inter',sans-serif; cursor:pointer; }
.insc-pastilles button[aria-pressed="true"] { border-color:var(--ember); background:rgba(226,113,29,0.12); color:var(--ember-fonce); }
.insc-consent { display:flex; gap:10px; align-items:flex-start; font-size:12.5px; color:var(--gris); line-height:1.5; font-weight:400; }
.insc-consent input { margin-top:3px; }
.insc-intime { margin:4px 0 2px; padding:11px 14px; border-radius:10px; background:rgba(74,107,80,0.1);
  border:1px solid rgba(74,107,80,0.3); color:#3E5C43; font-size:13px; }
.insc-btn { margin-top:6px; padding:14px 20px; border:none; border-radius:10px; background:var(--ember); color:var(--ink);
  font:700 15px 'Inter',sans-serif; cursor:pointer; }
.insc-btn:disabled { opacity:0.6; cursor:wait; }
.insc-bas { margin-top:18px; font-size:13.5px; color:var(--gris); text-align:center; }
.insc-lien { background:none; border:none; padding:0; color:var(--ember-fonce); font:600 13.5px 'Inter',sans-serif;
  text-decoration:underline; text-underline-offset:3px; cursor:pointer; }
.insc-titre-section { font-size:11.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.6px; color:var(--gris); margin:6px 0 -4px; }
@media (max-width:560px){ .insc-deux { grid-template-columns:1fr; } .insc-profil { flex-direction:column; } }
`;

export function InscriptionClient({ onRetour }) {
  const [f, setF] = useState({
    profil: "entreprise",
    nom: "",
    entreprise: "",
    secteur: "",
    fonction: "",
    email: "",
    telephone: "",
    focus: "",
    domaines: [],
    message: "",
    password: "",
    confirm: "",
    consent: false,
  });
  const [erreur, setErreur] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  const basculerDomaine = (k) => set({ domaines: f.domaines.includes(k) ? f.domaines.filter((x) => x !== k) : [...f.domaines, k] });

  const envoyer = async (e) => {
    e.preventDefault();
    if (!f.nom.trim()) return setErreur("Indiquez votre nom.");
    if (f.profil === "entreprise" && !f.entreprise.trim()) return setErreur("Indiquez le nom de votre entreprise.");
    if (!f.email.trim()) return setErreur("Indiquez votre adresse e-mail.");
    if (f.password.length < 8) return setErreur("Choisissez un mot de passe d'au moins 8 caractères.");
    if (f.password !== f.confirm) return setErreur("Les deux mots de passe ne sont pas identiques.");
    if (!f.consent) return setErreur("Merci de cocher la case de consentement pour créer votre espace.");
    setErreur("");
    setBusy(true);
    try {
      await signupClient({
        nom: f.nom.trim(),
        email: f.email.trim(),
        telephone: f.telephone.trim(),
        focus: f.focus.trim(),
        profil: f.profil,
        entreprise: f.entreprise.trim(),
        fonction: f.fonction.trim(),
        secteur: f.secteur.trim(),
        domaines: f.domaines,
        message: f.message.trim(),
        password: f.password,
        consent: true,
      });
      // La session s'ouvre : l'appli bascule d'elle-même sur l'écran d'attente.
    } catch (err) {
      setErreur(err.message || "Impossible de créer votre espace pour le moment.");
      setBusy(false);
    }
  };

  return (
    <div className="insc">
      <style>{CSS_INSC}</style>
      <h1>Créer mon compte</h1>
      <p className="insc-sous">Quelques informations sur vous, et votre espace est prêt.</p>
      <form className="insc-form" onSubmit={envoyer}>
        <MessageErreur texte={erreur} />

        <div className="insc-profil" role="radiogroup" aria-label="Vous êtes">
          <button type="button" aria-pressed={f.profil === "entreprise"} onClick={() => set({ profil: "entreprise" })}>
            <b>Une entreprise</b>
            <span>Vous suivez votre entreprise.</span>
          </button>
          <button type="button" aria-pressed={f.profil === "solo"} onClick={() => set({ profil: "solo" })}>
            <b>Entrepreneur solo</b>
            <span>Un suivi pour vous.</span>
          </button>
        </div>

        {f.profil === "entreprise" && (
          <div className="insc-deux">
            <label className="insc-champ">
              Nom de l'entreprise
              <input value={f.entreprise} onChange={(e) => set({ entreprise: e.target.value })} />
            </label>
            <label className="insc-champ">
              Secteur d'activité
              <input value={f.secteur} onChange={(e) => set({ secteur: e.target.value })} placeholder="Commerce, BTP…" />
            </label>
          </div>
        )}

        <div className="insc-deux">
          <label className="insc-champ">
            {f.profil === "entreprise" ? "Votre nom (dirigeant)" : "Votre nom et prénom"}
            <input value={f.nom} onChange={(e) => set({ nom: e.target.value })} autoComplete="name" />
          </label>
          {f.profil === "entreprise" ? (
            <label className="insc-champ">
              Votre fonction
              <input value={f.fonction} onChange={(e) => set({ fonction: e.target.value })} placeholder="Gérant, directeur…" />
            </label>
          ) : (
            <label className="insc-champ">
              Votre activité
              <input value={f.secteur} onChange={(e) => set({ secteur: e.target.value })} placeholder="Ce que vous faites" />
            </label>
          )}
        </div>

        <div className="insc-deux">
          <label className="insc-champ">
            Adresse e-mail
            <input type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} autoComplete="email" />
          </label>
          <label className="insc-champ">
            Téléphone (WhatsApp)
            <input value={f.telephone} onChange={(e) => set({ telephone: e.target.value })} placeholder="+225…" autoComplete="tel" />
          </label>
        </div>

        <label className="insc-champ">
          Votre objectif principal
          <input value={f.focus} onChange={(e) => set({ focus: e.target.value })} placeholder="Ex : remettre mes comptes en ordre" />
        </label>

        <div>
          <div className="insc-titre-section">Ce que vous voulez travailler</div>
          <div className="insc-pastilles" role="group" aria-label="Domaines">
            {DOMAINES_INSCRIPTION.map((d) => (
              <button key={d.key} type="button" aria-pressed={f.domaines.includes(d.key)} onClick={() => basculerDomaine(d.key)}>
                {d.titre}
              </button>
            ))}
          </div>
        </div>

        <label className="insc-champ">
          En quelques mots, ce que vous attendez (facultatif)
          <textarea value={f.message} onChange={(e) => set({ message: e.target.value })} maxLength={1000} placeholder="Votre situation, vos besoins…" />
        </label>

        <div className="insc-deux">
          <label className="insc-champ">
            Mot de passe (8 caractères min.)
            <input type="password" value={f.password} onChange={(e) => set({ password: e.target.value })} autoComplete="new-password" minLength={8} />
          </label>
          <label className="insc-champ">
            Confirmez le mot de passe
            <input type="password" value={f.confirm} onChange={(e) => set({ confirm: e.target.value })} autoComplete="new-password" minLength={8} />
          </label>
        </div>

        <p className="insc-intime">Personne d'autre que vous et la personne qui vous accompagne n'a accès à votre espace.</p>

        <label className="insc-consent">
          <input type="checkbox" checked={f.consent} onChange={(e) => set({ consent: e.target.checked })} />
          J'accepte d'être accompagné(e) par SYNCHRO et d'être recontacté(e) par SMS, appel ou WhatsApp au sujet de mon suivi
          (conformément au RGPD, je peux retirer ce consentement à tout moment).
        </label>

        <button type="submit" className="insc-btn" disabled={busy}>
          {busy ? "…" : "Créer mon espace"}
        </button>
      </form>
      <p className="insc-bas">
        Vous avez déjà un compte ?{" "}
        <button type="button" className="insc-lien" onClick={onRetour}>
          Se connecter
        </button>
      </p>
    </div>
  );
}
