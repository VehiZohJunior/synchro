import { useEffect, useRef, useState } from "react";

// Porte d'entrée en deux panneaux (connexion de Mon espace perso et de la tour de contrôle).
// Un panneau sombre « plan d'architecte » couvre une moitié de la carte ; quand on change de
// formulaire, il balaie la carte comme une vague et passe de l'autre côté. Le niveau à bulle
// du site se remet d'aplomb à chaque changement. Sur téléphone, le panneau devient un bandeau.

const CSS_PORTE = `
.pd { --ink:#1C2321; --paper:#F6F4EF; --ember:#E2711D; --ember-fonce:#A34A0B; --sage-clair:#86AD8C; --gris:#4B5552;
  position:relative; display:grid; grid-template-columns:1fr 1fr; min-height:540px; border-radius:22px; overflow:hidden;
  background:var(--paper); color:var(--ink); font-family:'Inter',sans-serif; line-height:1.55; box-shadow:0 24px 60px rgba(0,0,0,0.35); }
.pd *, .pd *::before, .pd *::after { box-sizing:border-box; }
.pd-cote { grid-row:1; display:flex; flex-direction:column; justify-content:center; padding:44px clamp(24px,4vw,56px);
  transition:opacity .35s ease .4s; }
.pd-cote-principal { grid-column:2; padding-left:calc(clamp(24px,4vw,56px) + 72px); }
.pd-cote-second { grid-column:1; padding-right:calc(clamp(24px,4vw,56px) + 72px); }
.pd-cote[data-actif="false"] { opacity:0; transition-delay:0s; pointer-events:none; }
.pd h1 { font-family:'Fraunces',serif; font-weight:600; font-size:clamp(26px,3vw,32px); line-height:1.15; margin:0 0 6px; }
.pd-sous { color:var(--gris); font-size:14px; margin:0 0 22px; }
.pd-form { display:flex; flex-direction:column; gap:14px; }
.pd-champ { display:flex; flex-direction:column; gap:6px; font-size:12.5px; font-weight:600; color:var(--gris); }
.pd-champ input { padding:12px 14px; border-radius:10px; border:1px solid rgba(28,35,33,0.2); background:#fff; color:var(--ink);
  font:400 14.5px 'Inter',sans-serif; outline:none; transition:border-color .2s, box-shadow .2s; }
.pd-champ input:focus { border-color:var(--ember); box-shadow:0 0 0 3px rgba(226,113,29,0.22); }
.pd-btn { margin-top:4px; padding:13px 20px; border:none; border-radius:10px; background:var(--ember); color:var(--ink);
  font:700 14.5px 'Inter',sans-serif; cursor:pointer; text-align:center; text-decoration:none; display:block; }
.pd-btn:hover { filter:brightness(1.06); }
.pd-btn:disabled { opacity:0.6; cursor:wait; }
.pd-btn-contour { background:transparent; border:1.5px solid rgba(28,35,33,0.35); }
.pd-bas { margin-top:20px; font-size:13.5px; color:var(--gris); text-align:center; }
.pd-android { margin-top:22px; padding-top:18px; border-top:1px solid rgba(28,35,33,0.12); }
.pd-android .pd-bas { font-size:12.5px; line-height:1.5; }
.pd-lien { background:none; border:none; padding:0; color:var(--ember-fonce); font:600 13.5px 'Inter',sans-serif; text-decoration:underline;
  text-underline-offset:3px; cursor:pointer; }
.pd-etapes { margin:0 0 20px; padding:0; list-style:none; display:flex; flex-direction:column; gap:14px; }
.pd-etapes li { display:grid; grid-template-columns:30px 1fr; gap:12px; font-size:14px; }
.pd-etapes b { display:block; color:var(--ink); }
.pd-etapes span.pd-num { width:30px; height:30px; border-radius:50%; border:1.5px solid var(--ink); display:flex; align-items:center;
  justify-content:center; font:600 13px 'Fraunces',serif; }
.pd-etapes p { margin:2px 0 0; color:var(--gris); }
.pd-erreur, .pd-info { padding:10px 14px; border-radius:10px; font-size:13.5px; margin-bottom:4px; }
.pd-erreur { background:rgba(180,101,74,0.12); border:1px solid rgba(180,101,74,0.45); color:#8A3D25; }
.pd-info { background:rgba(107,143,113,0.14); border:1px solid rgba(74,107,80,0.4); color:#3E5C43; }
.pd a:focus-visible, .pd button:focus-visible { outline:3px solid var(--ember); outline-offset:2px; }

.pd-panneau { position:absolute; top:0; bottom:0; left:0; width:50%; z-index:2; color:var(--paper);
  background-color:var(--ink);
  background-image:linear-gradient(rgba(246,244,239,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(246,244,239,0.06) 1px, transparent 1px);
  background-size:28px 28px; }
.pd[data-cote="second"] .pd-panneau { left:50%; }
.pd-anime[data-cote="second"] .pd-panneau { animation:pd-vers-droite .85s cubic-bezier(.7,0,.3,1); }
.pd-anime[data-cote="principal"] .pd-panneau { animation:pd-vers-gauche .85s cubic-bezier(.7,0,.3,1); }
@keyframes pd-vers-droite { 0% { left:0; width:50%; } 50% { left:0; width:100%; } 100% { left:50%; width:50%; } }
@keyframes pd-vers-gauche { 0% { left:50%; width:50%; } 50% { left:0; width:100%; } 100% { left:0; width:50%; } }
.pd-vague { position:absolute; top:0; height:100%; width:90px; right:-89px; color:var(--ink); }
.pd[data-cote="second"] .pd-vague { right:auto; left:-89px; transform:scaleX(-1); }
.pd-contenu { position:relative; height:100%; display:flex; flex-direction:column; justify-content:center; padding:44px clamp(24px,4vw,52px);
  animation:pd-apparait .5s ease .45s both; }
.pd-surtitre { text-transform:uppercase; letter-spacing:2px; font-size:11.5px; font-weight:700; color:var(--sage-clair); margin:0 0 14px; }
.pd-panneau h2 { font-family:'Fraunces',serif; font-weight:600; font-size:clamp(30px,3.6vw,42px); line-height:1.1; margin:0 0 14px; }
.pd-panneau p.pd-texte { margin:0; font-size:15px; color:rgba(246,244,239,0.84); max-width:34ch; }
.pd-niveau { width:100%; max-width:300px; margin-top:34px; color:var(--paper); }
.pd-bulle { animation:pd-aplomb 2.2s cubic-bezier(.3,1.4,.5,1) .5s both; }
@keyframes pd-aplomb { 0% { transform:translateX(-90px); } 60% { transform:translateX(10px); } 100% { transform:translateX(0); } }
@keyframes pd-apparait { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:none; } }

@media (max-width: 760px) {
  .pd { grid-template-columns:1fr; min-height:0; }
  .pd-panneau, .pd[data-cote="second"] .pd-panneau { position:relative; left:auto; width:auto; grid-row:1; grid-column:1; animation:none !important; }
  .pd-vague { display:none; }
  .pd-contenu { padding:28px 24px 24px; animation:none; }
  .pd-panneau h2 { font-size:28px; }
  .pd-niveau { max-width:200px; margin-top:18px; }
  .pd-cote, .pd-cote-principal, .pd-cote-second { grid-column:1; grid-row:2; padding:28px 22px 32px; transition:none; }
  .pd-cote[data-actif="false"] { display:none; }
}
@media (prefers-reduced-motion: reduce) {
  .pd-panneau, .pd-contenu, .pd-bulle { animation:none !important; }
  .pd-cote { transition:none; }
}
`;

function Niveau() {
  return (
    <svg className="pd-niveau" viewBox="0 0 420 120" aria-hidden="true">
      <rect x="6" y="30" width="408" height="60" rx="12" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" />
      <rect x="150" y="42" width="120" height="36" rx="18" fill="rgba(107,143,113,0.18)" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.5" />
      <line x1="196" y1="40" x2="196" y2="80" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.5" />
      <line x1="224" y1="40" x2="224" y2="80" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.5" />
      <ellipse className="pd-bulle" cx="210" cy="60" rx="13" ry="11" fill="#E2711D" />
      {[40, 80, 340, 380].map((x) => (
        <line key={x} x1={x} y1="30" x2={x} y2="40" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.5" />
      ))}
    </svg>
  );
}

/**
 * cote : "principal" (panneau à gauche, formulaire principal à droite) ou "second" (l'inverse).
 * panneau : { surtitre, titre, texte } affiché dans le panneau sombre pour le côté actif.
 * principal / second : contenu de chaque côté (formulaires).
 */
export function PorteDouble({ cote, panneau, principal, second }) {
  const racine = useRef(null);
  const [anime, setAnime] = useState(false);
  const premier = useRef(true);

  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    setAnime(true);
    // Le clavier suit le changement : on place le curseur dans le formulaire qui vient d'apparaître.
    const actif = racine.current?.querySelector('[data-actif="true"]');
    const cible = actif?.querySelector("input, a, button");
    cible?.focus({ preventScroll: true });
  }, [cote]);

  return (
    <div ref={racine} className={"pd" + (anime ? " pd-anime" : "")} data-cote={cote}>
      <style>{CSS_PORTE}</style>
      <section className="pd-cote pd-cote-principal" data-actif={cote === "principal"} inert={cote !== "principal"}>
        {principal}
      </section>
      <section className="pd-cote pd-cote-second" data-actif={cote === "second"} inert={cote !== "second"}>
        {second}
      </section>
      <div className="pd-panneau">
        <svg className="pd-vague" viewBox="0 0 90 540" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0,0 H34 C96,110 6,230 52,350 C78,420 30,480 24,540 H0 Z" fill="currentColor" />
        </svg>
        <div className="pd-contenu" key={cote}>
          <p className="pd-surtitre">{panneau.surtitre}</p>
          <h2>{panneau.titre}</h2>
          <p className="pd-texte">{panneau.texte}</p>
          <Niveau />
        </div>
      </div>
    </div>
  );
}

export function MessageErreur({ texte }) {
  if (!texte) return null;
  return (
    <div className="pd-erreur" role="alert">
      {texte}
    </div>
  );
}

export function MessageInfo({ texte }) {
  if (!texte) return null;
  return (
    <div className="pd-info" role="status">
      {texte}
    </div>
  );
}
