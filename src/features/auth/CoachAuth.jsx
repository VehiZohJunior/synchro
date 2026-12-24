import { useEffect, useState } from "react";
import { login, signupCoach } from "../../lib/auth";
import { PorteDouble, MessageErreur } from "./PorteDouble";

// Bouton « Installer l'appli » de la Tour de contrôle : visible seulement quand l'APK Tour est publié
// (android-tour-version.json) et jamais à l'intérieur de l'appli elle-même. Appli séparée de l'Espace client.
function InstallerTour() {
  const [appli, setAppli] = useState(null);
  useEffect(() => {
    const dansAppli = window.matchMedia?.("(display-mode: standalone)").matches || document.referrer.startsWith("android-app://");
    if (dansAppli || /iPhone|iPad|iPod/i.test(navigator.userAgent)) return;
    fetch("/android-tour-version.json", { cache: "no-store" })
      .then((r) => (r.ok && (r.headers.get("content-type") || "").includes("json") ? r.json() : null))
      .then((v) => v?.fichier && setAppli(v))
      .catch(() => {});
  }, []);
  if (!appli) return null;
  return (
    <div className="pd-android">
      <a className="pd-btn pd-btn-contour" href={appli.fichier} download>
        Installer l'appli Tour de contrôle
      </a>
      <p className="pd-bas" style={{ marginTop: 8 }}>
        L'appli de pilotage, pour vous seul. Après le téléchargement, ouvrez le fichier puis appuyez sur « Installer ». Si Android le demande, autorisez votre navigateur à installer cette appli : elle vient de SYNCHRO, pas du Play Store.
      </p>
    </div>
  );
}

const PANNEAUX = {
  principal: {
    surtitre: "Tour de contrôle",
    titre: "Bon retour.",
    texte: "Tout le cabinet d'un coup d'œil : demandes, dossiers, modules et résultats.",
  },
  second: {
    surtitre: "Tour de contrôle",
    titre: "Bienvenue.",
    texte: "Accès réservé au fondateur de SYNCHRO, avec le code d'inscription.",
  },
};

export function CoachAuth() {
  const [cote, setCote] = useState("principal"); // principal = connexion | second = création du compte
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nom, setNom] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const changer = (vers) => {
    setError("");
    setCote(vers);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (cote === "second") {
        await signupCoach({ email, password, nom, code });
      } else {
        await login(email, password, "tour");
      }
    } catch (err) {
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  };

  // Les deux formulaires partagent l'e-mail et le mot de passe saisis.
  const champsCompte = (nouveau) => (
    <>
      <label className="pd-champ">
        Adresse e-mail
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </label>
      <label className="pd-champ">
        Mot de passe
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={nouveau ? "new-password" : "current-password"}
          required
          minLength={8}
        />
      </label>
    </>
  );

  const connexion = (
    <>
      <h1>Connexion</h1>
      <p className="pd-sous">Accès réservé au fondateur de SYNCHRO.</p>
      <form className="pd-form" onSubmit={submit}>
        {cote === "principal" && <MessageErreur texte={error} />}
        {champsCompte(false)}
        <button type="submit" className="pd-btn" disabled={busy}>
          {busy && cote === "principal" ? "…" : "Se connecter"}
        </button>
      </form>
      <p className="pd-bas">
        Pas encore de compte ?{" "}
        <button type="button" className="pd-lien" onClick={() => changer("second")}>
          En créer un
        </button>
      </p>
      <InstallerTour />
    </>
  );

  const inscription = (
    <>
      <h1>Créer votre compte</h1>
      <p className="pd-sous">Le code d'inscription est donné par l'administrateur.</p>
      <form className="pd-form" onSubmit={submit}>
        {cote === "second" && <MessageErreur texte={error} />}
        <label className="pd-champ">
          Votre nom
          <input value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="name" required />
        </label>
        <label className="pd-champ">
          Code d'inscription
          <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" required />
        </label>
        {champsCompte(true)}
        <button type="submit" className="pd-btn" disabled={busy}>
          {busy && cote === "second" ? "…" : "Créer mon compte"}
        </button>
      </form>
      <p className="pd-bas">
        Déjà un compte ?{" "}
        <button type="button" className="pd-lien" onClick={() => changer("principal")}>
          Se connecter
        </button>
      </p>
    </>
  );

  return (
    <div style={{ padding: "24px clamp(12px,3vw,32px) 32px" }}>
      <PorteDouble cote={cote} panneau={PANNEAUX[cote]} principal={connexion} second={inscription} />
    </div>
  );
}
