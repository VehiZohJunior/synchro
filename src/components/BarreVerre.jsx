import { useEffect, useLayoutEffect, useRef, useState } from "react";

// Barre de menu « en verre » repliable (tour de contrôle, puis Mon espace perso).
// Dépliée : icônes + noms, sections, compteurs. Repliée : une colonne d'icônes, le nom apparaît
// dans une bulle au survol ou au clavier. Sur téléphone, elle reste dépliée en haut de l'écran.

const CSS_BARRE = `
/* Navigation « en verre » : trois blocs flottants translucides (marque, rubriques, profil),
   le fond de l'écran transparaît au travers (effet verre dépoli). */
.tb { --paper:#F6F4EF; --ember:#E2711D; --ink:#1C2321; --sage:#6B8F71;
  position:relative; z-index:3; flex-shrink:0; width:258px; margin:14px 0 14px 14px; padding:0;
  display:flex; flex-direction:column; gap:12px; color:var(--paper); font-family:'Inter',sans-serif;
  transition:width .38s cubic-bezier(.4,0,.2,1); }
.tb-replie { width:82px; }
.tb button { font-family:inherit; }
/* Le verre dépoli commun aux trois blocs. */
.tb-tete, .tb-nav, .tb-pied {
  position:relative; border-radius:20px;
  background:linear-gradient(165deg, rgba(246,244,239,0.13), rgba(246,244,239,0.035));
  border:1px solid rgba(246,244,239,0.16);
  box-shadow:inset 0 1px 0 rgba(255,255,255,0.14), 0 16px 40px rgba(0,0,0,0.34);
  backdrop-filter:blur(22px) saturate(165%); -webkit-backdrop-filter:blur(22px) saturate(165%); }
.tb-nav { display:flex; flex-direction:column; padding:12px 12px 14px; }
.tb-corps { display:flex; flex-direction:column; flex:1 1 auto; min-height:0; gap:12px; }
.tb-burger { display:none; width:42px; height:42px; flex-shrink:0; border-radius:11px; align-items:center; justify-content:center; cursor:pointer;
  background:rgba(246,244,239,0.08); border:1px solid rgba(246,244,239,0.16); color:var(--paper); padding:0; }
.tb-tete { display:flex; align-items:center; gap:11px; padding:13px 14px; min-height:50px; }
.tb-logo { width:38px; height:38px; flex-shrink:0; border-radius:12px; background:var(--tb-accent, var(--ember)); color:var(--ink);
  display:flex; align-items:center; justify-content:center; font:700 19px 'Fraunces',serif; box-shadow:0 6px 14px rgba(0,0,0,0.3); }
.tb-logo-img { height:26px; width:auto; max-width:150px; flex-shrink:0; display:block; }
.tb-replie .tb-logo-img { height:auto; max-width:42px; margin:0 auto; }
.tb-marque b { display:block; font-size:13.5px; letter-spacing:.2px; }
.tb-marque span { display:block; font-size:11.5px; color:rgba(246,244,239,0.6); }
.tb-replier { position:absolute; top:22px; right:-13px; width:26px; height:26px; border-radius:50%; cursor:pointer; padding:0;
  display:flex; align-items:center; justify-content:center; color:var(--paper);
  background:rgba(40,48,46,0.92); border:1px solid rgba(246,244,239,0.22); box-shadow:0 4px 10px rgba(0,0,0,0.35); }
.tb-replier svg { transition:transform .38s ease; }
.tb-replie .tb-replier svg { transform:rotate(180deg); }
.tb-texte { white-space:nowrap; overflow:hidden; min-width:0; transition:opacity .2s ease .14s; }
.tb-replie .tb-texte { opacity:0; width:0; flex:0 0 0; transition-delay:0s; }

.tb-bascule { display:flex; gap:4px; padding:4px; border-radius:13px; background:rgba(0,0,0,0.22); margin-bottom:6px; }
.tb-replie .tb-bascule { flex-direction:column; }
.tb-bascule button { position:relative; flex:1; display:flex; align-items:center; justify-content:center; gap:6px; padding:8px 6px; border:none;
  border-radius:10px; background:transparent; color:rgba(246,244,239,0.72); font-size:12px; font-weight:700; cursor:pointer; }
.tb-bascule button[aria-selected="true"] { background:var(--ember); color:var(--ink); }

.tb-section { display:flex; flex-direction:column; gap:3px; }
.tb-titre-section { padding:14px 12px 6px; font-size:10.5px; font-weight:700; letter-spacing:1px; text-transform:uppercase; color:rgba(246,244,239,0.48);
  white-space:nowrap; overflow:hidden; }
.tb-replie .tb-titre-section { font-size:0; padding:12px 0 8px; }
.tb-replie .tb-titre-section::before { content:""; display:block; height:1px; margin:0 16px; background:rgba(246,244,239,0.16); }
.tb-item { position:relative; display:flex; align-items:center; gap:12px; width:100%; padding:10px 12px; border-radius:12px;
  border:1px solid transparent; background:none; color:rgba(246,244,239,0.76); font-size:13.5px; font-weight:600; text-align:left; cursor:pointer;
  transition:background .2s, color .2s; }
.tb-replie .tb-item, .tb-replie .tb-bascule button { justify-content:center; padding-left:0; padding-right:0; }
.tb-item:hover { background:rgba(246,244,239,0.07); color:var(--paper); }
.tb-item[aria-current="page"] { color:#fff; border-color:rgba(246,244,239,0.22);
  background:linear-gradient(180deg, rgba(246,244,239,0.17), rgba(246,244,239,0.07));
  box-shadow:inset 0 1px 0 rgba(255,255,255,0.18), 0 6px 16px rgba(0,0,0,0.25); }
.tb-item[aria-current="page"] .tb-icone { color:var(--tb-accent, var(--ember)); }
.tb-icone { width:20px; height:20px; flex-shrink:0; }
.tb-badge { margin-left:auto; min-width:22px; height:20px; padding:0 7px; border-radius:10px; display:flex; align-items:center; justify-content:center;
  font-size:11px; font-weight:700; background:rgba(246,244,239,0.13); color:var(--paper); }
.tb-badge-alerte { background:var(--ember); color:var(--ink); }
.tb-replie .tb-badge { position:absolute; top:4px; left:calc(50% + 4px); min-width:16px; height:16px; padding:0 4px; margin:0; font-size:9.5px; }
.tb-replie .tb-badge:not(.tb-badge-alerte) { display:none; }

.tb-replie .tb-item::after, .tb-replie .tb-bascule button::after, .tb-replie .tb-sortir::after { content:attr(data-label); position:absolute; left:calc(100% + 16px); top:50%;
  transform:translate(-4px,-50%); padding:6px 11px; border-radius:9px; white-space:nowrap; pointer-events:none; opacity:0; z-index:5;
  background:rgba(28,35,33,0.95); border:1px solid rgba(246,244,239,0.18); color:var(--paper); font-size:12px; font-weight:600;
  box-shadow:0 6px 16px rgba(0,0,0,0.35); transition:opacity .15s, transform .15s; }
.tb-replie .tb-item:hover::after, .tb-replie .tb-item:focus-visible::after,
.tb-replie .tb-bascule button:hover::after, .tb-replie .tb-bascule button:focus-visible::after,
.tb-replie .tb-sortir:hover::after, .tb-replie .tb-sortir:focus-visible::after { opacity:1; transform:translate(0,-50%); }

.tb-bloc { margin:16px 2px 4px; }
.tb-replie .tb-bloc { display:none; }
.tb-bloc-replie { display:none; }
.tb-replie .tb-bloc-replie { display:flex; margin-top:6px; }
.tb-extra { margin-top:auto; padding-top:16px; }
.tb-replie .tb-extra { display:none; }
.tb-pied { display:flex; flex-direction:column; gap:10px; margin-top:auto; padding:12px; }
.tb-replie .tb-pied { padding:12px 6px; align-items:center; }
.tb-pied-haut { display:flex; align-items:center; gap:10px; }
.tb-replie .tb-pied-haut { flex-direction:column; gap:0; }
.tb-avatar { width:34px; height:34px; flex-shrink:0; border-radius:50%; background:var(--sage); color:var(--ink); display:flex; align-items:center;
  justify-content:center; font-weight:700; font-size:13px; position:relative; }
.tb-avatar::after { content:""; position:absolute; right:-1px; bottom:-1px; width:10px; height:10px; border-radius:50%; background:#86AD8C;
  border:2px solid #232a28; }
.tb-pied-haut .tb-texte { flex:1; min-width:0; }
.tb-replie .tb-pied-haut .tb-texte { display:none; }
.tb-pied-haut .tb-texte b { display:block; font-size:13px; overflow:hidden; text-overflow:ellipsis; }
.tb-pied-haut .tb-texte span { display:block; font-size:11.5px; color:rgba(246,244,239,0.58); }
.tb-sortir { position:relative; display:flex; align-items:center; justify-content:center; gap:8px; width:100%; padding:11px; border-radius:11px;
  cursor:pointer; background:rgba(226,113,29,0.16); border:1px solid rgba(226,113,29,0.55); color:var(--paper); font-size:13px; font-weight:700; }
.tb-sortir:hover { background:rgba(226,113,29,0.28); }
.tb-replie .tb-sortir { width:auto; padding:10px; }
.tb-replie .tb-sortir .tb-texte { display:none; }
.tb a:focus-visible, .tb button:focus-visible, .tb select:focus-visible { outline:3px solid var(--ember); outline-offset:2px; }

/* Thème CLAIR (espace client) : verre crème lumineux par-dessus la photo chaleureuse,
   texte sombre. La tour de contrôle garde le verre sombre. */
.tb-clair { color:#2A2622; }
.tb-clair .tb-tete, .tb-clair .tb-nav, .tb-clair .tb-pied {
  background:linear-gradient(170deg, rgba(255,253,250,0.80), rgba(255,252,248,0.60));
  border:1px solid rgba(255,255,255,0.85);
  box-shadow:inset 0 1px 0 rgba(255,255,255,0.9), 0 18px 44px rgba(60,45,30,0.22); }
.tb-clair .tb-marque b { color:#231F1B; }
.tb-clair .tb-marque span { color:rgba(40,36,30,0.62); }
.tb-clair .tb-titre-section { color:rgba(40,36,30,0.5); }
.tb-clair .tb-titre-section::before { background:rgba(40,30,20,0.14); }
.tb-clair .tb-item { color:rgba(38,34,28,0.82); }
.tb-clair .tb-item:hover { background:rgba(40,30,20,0.06); color:#211D18; }
.tb-clair .tb-item[aria-current="page"] { color:#201C17; border-color:rgba(255,255,255,0.9);
  background:linear-gradient(180deg, rgba(255,255,255,0.95), rgba(255,255,255,0.72));
  box-shadow:inset 0 1px 0 rgba(255,255,255,0.95), 0 6px 16px rgba(60,45,30,0.16); }
.tb-clair .tb-item[aria-current="page"] .tb-icone { color:var(--tb-accent, var(--ember)); }
.tb-clair .tb-burger { background:rgba(40,30,20,0.06); border-color:rgba(40,30,20,0.16); color:#2A2622; }
.tb-clair .tb-badge { background:rgba(40,30,20,0.1); color:#2A2622; }
.tb-clair .tb-badge-alerte { background:var(--ember); color:#fff; }
.tb-clair .tb-replier { background:rgba(255,253,250,0.94); color:#2A2622; border-color:rgba(40,30,20,0.18); }
.tb-clair .tb-bascule { background:rgba(40,30,20,0.08); }
.tb-clair .tb-bascule button { color:rgba(40,36,30,0.7); }
.tb-clair .tb-pied-haut .tb-texte b { color:#231F1B; }
.tb-clair .tb-pied-haut .tb-texte span { color:rgba(40,36,30,0.6); }
.tb-clair .tb-sortir { background:rgba(226,113,29,0.16); border-color:rgba(226,113,29,0.5); color:#8a3d08; }
.tb-clair .tb-sortir:hover { background:rgba(226,113,29,0.24); }

/* Pastille « verre liquide » (espace client) : un seul reflet qui glisse d'une rubrique à l'autre
   en s'étirant au passage, derrière les icônes. La rubrique active ne porte plus son propre fond. */
.tb-sel { position:absolute; left:12px; right:12px; top:0; height:0; border-radius:12px; z-index:0; opacity:0; pointer-events:none;
  background:linear-gradient(180deg, rgba(255,255,255,0.95), rgba(255,255,255,0.72));
  border:1px solid rgba(255,255,255,0.9);
  box-shadow:inset 0 1px 0 rgba(255,255,255,0.95), 0 6px 16px rgba(60,45,30,0.16);
  transition:transform .5s cubic-bezier(.34,1.3,.5,1), height .5s cubic-bezier(.34,1.3,.5,1); }
.tb-liquide .tb-item { z-index:1; }
@media (min-width: 761px) {
  .tb-liquide .tb-item[aria-current="page"] { background:transparent; border-color:transparent; box-shadow:none; }
  .tb-liquide .tb-item:hover { background:rgba(40,30,20,0.05); }
}
@media (max-width: 760px) { .tb-sel { display:none; } }

@media (max-width: 760px) {
  .tb { width:auto; margin:12px 12px 0; padding:0; gap:10px; }
  .tb-replier { display:none; }
  .tb-tete { padding:11px 14px; min-height:0; align-items:center; }
  .tb-burger { display:flex; margin-left:auto; }
  .tb-corps { display:none; margin-top:12px; }
  .tb.tb-ouvert .tb-corps { display:flex; }
  .tb-section { flex-direction:row; flex-wrap:wrap; gap:6px; }
  .tb-titre-section { width:100%; padding:10px 4px 2px; }
  .tb-item { width:auto; flex:1 1 auto; padding:11px 12px; }
  .tb-extra { display:none; }
}
@media (prefers-reduced-motion: reduce) {
  .tb, .tb-texte, .tb-replier svg, .tb-sel { transition:none; }
}
`;

const TRACES = {
  tableau: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  demandes: "M3 6h18v12H3zM3 7l9 6 9-6",
  dossiers: "M3 7h7l2 2h9v10H3z",
  resultats: "M3 17l6-6 4 4 8-8M15 7h6v6",
  relances: "M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20h4",
  programme: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
  taches: "M4 4h16v16H4zM8 12l3 3 5-6",
  habitudes: "M20 12a8 8 0 11-3-6.2M20 4v5h-5",
  focus: "M12 21a9 9 0 110-18 9 9 0 010 18zM12 16a4 4 0 110-8 4 4 0 010 8z",
  etat: "M3 12h4l3-7 4 14 3-7h4",
  comptes: "M9 11a4 4 0 110-8 4 4 0 010 8zM2 21v-1a6 6 0 0112 0v1M16 3.5a4 4 0 010 7M18 14a6 6 0 014 6v1",
  admin: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z",
  dev: "M4 5h16v14H4zM8 10l3 2-3 2M13 15h4",
  voir: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 110-6 3 3 0 010 6z",
  sortie: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  chevron: "M15 6l-6 6 6 6",
  menu: "M4 7h16M4 12h16M4 17h16",
  croix: "M6 6l12 12M18 6L6 18",
  accueil: "M3 11l9-7 9 7v9h-6v-6H9v6H3z",
  seances: "M4 5h16v15H4zM4 9h16M8 3v4M16 3v4",
  point: "M12 3a9 9 0 100 18 9 9 0 000-18zM8 12l3 3 5-6",
  agenda: "M4 5h16v15H4zM4 9h16M8 3v4M16 3v4M9 14l2 2 4-4",
  compta: "M4 4h16v16H4zM8 9h8M8 13h8M8 17h5",
  diagnostic: "M9 3h6v3H9zM15 5h3v16H6V5h3M9 12h6M9 16h4",
  outils: "M14.5 6.5a4 4 0 00-5 5L4 17l3 3 5.5-5.5a4 4 0 005-5l-2.5 2.5-2.5-.5-.5-2.5z",
  messages: "M4 5h16v11H9l-5 4z",
  compte: "M12 12a4 4 0 110-8 4 4 0 010 8zM4 21a8 8 0 0116 0",
};

export function Icone({ nom, taille }) {
  return (
    <svg className="tb-icone" style={taille ? { width: taille, height: taille } : undefined} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRACES[nom] || TRACES.tableau} />
    </svg>
  );
}

function useEstTelephone() {
  const requete = "(max-width: 760px)";
  const [tel, setTel] = useState(() => typeof window !== "undefined" && window.matchMedia(requete).matches);
  useEffect(() => {
    const mq = window.matchMedia(requete);
    const maj = () => setTel(mq.matches);
    mq.addEventListener("change", maj);
    return () => mq.removeEventListener("change", maj);
  }, []);
  return tel;
}

function Badge({ badge }) {
  if (!badge || !badge.n) return null;
  return <span className={"tb-badge" + (badge.alerte ? " tb-badge-alerte" : "")}>{badge.n > 99 ? "99+" : badge.n}</span>;
}

/**
 * cleMemoire : clé localStorage pour garder la barre repliée ou dépliée d'une visite à l'autre.
 * marque : { initiale, titre, sousTitre }
 * bascules : [{ key, label, icone, actif, onClick }] (facultatif : choix d'espace en haut)
 * sections : [{ titre?, items: [{ key, label, icone, actif, onClick, badge?: { n, alerte } }] }]
 * bloc : contenu affiché seulement barre dépliée ; blocReplie : { label, icone } montré barre repliée (déplie la barre)
 * extra : contenu en bas, barre dépliée seulement ; pied : { nom, detail, onSortir }
 * accent : couleur du logo et de l'icône active (braise par défaut)
 */
export function BarreVerre({ cleMemoire, marque, bascules, sections, bloc, blocReplie, extra, pied, label, accent, clair = false, liquide = false }) {
  const tel = useEstTelephone();
  const [replieChoix, setReplieChoix] = useState(() => {
    try {
      return localStorage.getItem(cleMemoire) === "repliee";
    } catch {
      return false;
    }
  });
  const replie = replieChoix && !tel;
  const [ouvertTel, setOuvertTel] = useState(false);
  const fermer = () => {
    if (tel) setOuvertTel(false);
  };
  const basculer = (valeur) => {
    setReplieChoix(valeur);
    try {
      localStorage.setItem(cleMemoire, valeur ? "repliee" : "depliee");
    } catch {
      /* stockage indisponible : la barre garde son état pour cette visite seulement */
    }
  };

  // Pastille « verre liquide » : elle suit la rubrique active et s'étire pendant le trajet.
  const navRef = useRef(null);
  const selRef = useRef(null);
  const premier = useRef(true);
  const prevKey = useRef(null);
  const actifKey = sections.flatMap((s) => s.items).find((it) => it.actif)?.key;

  useLayoutEffect(() => {
    if (!liquide) return;
    const nav = navRef.current;
    const sel = selRef.current;
    if (!nav || !sel) return;
    if (tel) {
      sel.style.opacity = "0";
      prevKey.current = actifKey;
      return;
    }
    const actif = nav.querySelector('.tb-item[aria-current="page"]');
    if (!actif) {
      sel.style.opacity = "0";
      prevKey.current = actifKey;
      return;
    }
    const top = actif.offsetTop;
    const h = actif.offsetHeight;
    const reduit = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const poser = (y, hh) => {
      sel.style.transform = `translateY(${y}px)`;
      sel.style.height = `${hh}px`;
    };
    sel.style.opacity = "1";
    const animer = !premier.current && prevKey.current !== actifKey && !reduit;
    if (!animer) {
      const t = sel.style.transition;
      sel.style.transition = "none";
      poser(top, h);
      void sel.offsetWidth;
      sel.style.transition = t;
    } else {
      const pt = sel._top ?? top;
      const ph = sel._h ?? h;
      const a = Math.min(pt, top);
      const b = Math.max(pt + ph, top + h);
      poser(a, b - a); // la pastille s'étire sur tout le trajet…
      clearTimeout(sel._t);
      sel._t = setTimeout(() => poser(top, h), 180); // …puis se resserre sur la rubrique
    }
    sel._top = top;
    sel._h = h;
    premier.current = false;
    prevKey.current = actifKey;
  }, [actifKey, liquide, tel, replie]);

  useEffect(() => {
    if (!liquide) return undefined;
    const replacer = () => {
      const nav = navRef.current;
      const sel = selRef.current;
      if (!nav || !sel || tel) return;
      const actif = nav.querySelector('.tb-item[aria-current="page"]');
      if (!actif) return;
      const prev = sel.style.transition;
      sel.style.transition = "none";
      sel.style.transform = `translateY(${actif.offsetTop}px)`;
      sel.style.height = `${actif.offsetHeight}px`;
      sel._top = actif.offsetTop;
      sel._h = actif.offsetHeight;
      void sel.offsetWidth;
      sel.style.transition = prev;
    };
    window.addEventListener("resize", replacer);
    const t = setTimeout(replacer, 420); // après l'animation de repli/dépli de la barre
    return () => {
      window.removeEventListener("resize", replacer);
      clearTimeout(t);
    };
  }, [liquide, tel, replie]);

  return (
    <nav className={"tb" + (replie ? " tb-replie" : "") + (tel && ouvertTel ? " tb-ouvert" : "") + (clair ? " tb-clair" : "") + (liquide ? " tb-liquide" : "")} aria-label={label} style={accent ? { "--tb-accent": accent } : undefined}>
      <style>{CSS_BARRE}</style>
      <div className="tb-tete">
        {marque.logo ? (
          <img className="tb-logo-img" src={marque.logo} alt={marque.titre || "SYNCHRO"} />
        ) : (
          <span className="tb-logo" aria-hidden="true">{marque.initiale}</span>
        )}
        <span className="tb-marque tb-texte">
          <b>{marque.titre}</b>
          <span>{marque.sousTitre}</span>
        </span>
        {tel && (
          <button type="button" className="tb-burger" onClick={() => setOuvertTel((o) => !o)} aria-expanded={ouvertTel} aria-label={ouvertTel ? "Fermer le menu" : "Ouvrir le menu"}>
            <Icone nom={ouvertTel ? "croix" : "menu"} taille={22} />
          </button>
        )}
      </div>
      {!tel && (
        <button type="button" className="tb-replier" onClick={() => basculer(!replie)} aria-expanded={!replie} aria-label={replie ? "Déplier le menu" : "Replier le menu"}>
          <Icone nom="chevron" taille={14} />
        </button>
      )}

      <div className="tb-corps">
      <div className="tb-nav" ref={navRef}>
      {liquide && <span className="tb-sel" ref={selRef} aria-hidden="true" />}
      {bascules && (
        <div className="tb-bascule" role="tablist" aria-label="Espaces">
          {bascules.map((b) => (
            <button key={b.key} type="button" role="tab" aria-selected={b.actif} data-label={b.label} onClick={() => { b.onClick(); fermer(); }}>
              {replie && <Icone nom={b.icone} taille={18} />}
              <span className="tb-texte">{b.label}</span>
            </button>
          ))}
        </div>
      )}

      {sections.map((s, i) => (
        <div className="tb-section" key={s.titre || i}>
          {s.titre && <div className="tb-titre-section">{s.titre}</div>}
          {s.items.map((it) => (
            <button key={it.key} type="button" className="tb-item" data-label={it.label} aria-current={it.actif ? "page" : undefined} onClick={() => { it.onClick(); fermer(); }}>
              <Icone nom={it.icone} />
              <span className="tb-texte">{it.label}</span>
              <Badge badge={it.badge} />
            </button>
          ))}
        </div>
      ))}

      {bloc && <div className="tb-bloc">{bloc}</div>}
      {bloc && blocReplie && (
        <div className="tb-section tb-bloc-replie">
          <button type="button" className="tb-item" data-label={blocReplie.label} onClick={() => basculer(false)}>
            <Icone nom={blocReplie.icone} />
            <span className="tb-texte">{blocReplie.label}</span>
          </button>
        </div>
      )}

      {extra && <div className="tb-extra">{extra}</div>}
      </div>

      {pied && (
        <div className="tb-pied">
          <div className="tb-pied-haut">
            <span className="tb-avatar" aria-hidden="true">
              {(pied.nom || "?").trim().charAt(0).toUpperCase()}
            </span>
            <span className="tb-texte">
              <b>{pied.nom}</b>
              <span>{pied.detail}</span>
            </span>
          </div>
          {pied.onSortir && (
            <button type="button" className="tb-sortir" data-label="Déconnexion" aria-label="Déconnexion" onClick={pied.onSortir}>
              <Icone nom="sortie" taille={18} />
              <span className="tb-texte">Déconnexion</span>
            </button>
          )}
        </div>
      )}
      </div>
    </nav>
  );
}
