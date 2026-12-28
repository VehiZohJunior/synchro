// Styles du site public. Image directrice : le plan d'architecte et le niveau à bulle
// (structure, cotes numérotées, traits fins), dans les couleurs de SYNCHRO.
export const CSS_VITRINE = `
body:has(.sv) { padding:0; display:block; background:#1C2321; }
.sv { --ink:#1C2321; --paper:#F6F4EF; --sand:#E4DCCB; --ember:#E2711D; --ember-fonce:#A34A0B; --sage:#6B8F71; --sage-fonce:#4A6B50; --sage-clair:#86AD8C; --gris:#4B5552;
  color-scheme:light; background:var(--paper); color:var(--ink); font-family:'Inter',sans-serif; line-height:1.6; min-height:100vh; }
.sv *, .sv *::before, .sv *::after { box-sizing:border-box; }
.sv h1, .sv h2, .sv h3 { font-family:'Fraunces',serif; line-height:1.15; margin:0; font-weight:600; }
.sv a { color:inherit; }
.sv-saut { position:absolute; left:-9999px; top:8px; background:var(--ember); color:var(--ink); padding:8px 14px; border-radius:8px; z-index:10; }
.sv-saut:focus { left:12px; }

.sv-entete { position:sticky; top:0; z-index:5; display:flex; align-items:center; gap:24px; padding:8px clamp(16px,4vw,48px);
  background:var(--ink); color:var(--paper); border-bottom:1px solid rgba(246,244,239,0.1); }
.sv-marque img { display:block; width:180px; height:54px; object-fit:contain; }
.sv-nav-bureau { display:flex; gap:22px; margin-left:auto; font-size:14px; }
.sv-nav-bureau a { text-decoration:none; color:rgba(246,244,239,0.78); }
.sv-nav-bureau a:hover { color:var(--paper); }
.sv-menu-bouton { display:none; margin-left:auto; align-items:center; justify-content:center; width:44px; height:40px;
  background:transparent; color:var(--paper); border:1px solid rgba(246,244,239,0.35); border-radius:10px; cursor:pointer; }
.sv-sr { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0 0 0 0); border:0; }
.sv-menu-mobile { display:none; }

.sv-btn { display:inline-block; background:var(--ember); color:var(--ink); border:none; border-radius:10px; padding:12px 20px;
  font:700 14.5px 'Inter',sans-serif; text-decoration:none; cursor:pointer; white-space:nowrap; }
.sv-btn:hover { filter:brightness(1.07); }
.sv-btn:disabled { opacity:0.6; cursor:wait; }
.sv-btn-clair { background:transparent; color:var(--paper); border:1px solid rgba(246,244,239,0.35); }
.sv a:focus-visible, .sv button:focus-visible, .sv input:focus-visible, .sv textarea:focus-visible { outline:3px solid var(--ember); outline-offset:2px; }

.sv-heros { position:relative; display:grid; grid-template-columns:1.25fr 1fr; gap:40px; align-items:center;
  padding:clamp(48px,8vw,110px) clamp(16px,6vw,80px); background-color:var(--ink); color:var(--paper);
  background-image:linear-gradient(rgba(246,244,239,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(246,244,239,0.05) 1px, transparent 1px);
  background-size:32px 32px; }
.sv-surtitre { text-transform:uppercase; letter-spacing:2px; font-size:12px; font-weight:700; color:var(--sage-clair); margin:0 0 18px; }
.sv-heros h1 { font-size:clamp(36px,5.6vw,64px); max-width:14ch; }
.sv-chapeau { font-size:clamp(16px,1.6vw,18.5px); color:rgba(246,244,239,0.85); max-width:56ch; margin:22px 0 30px; }
.sv-actions { display:flex; gap:22px; align-items:center; flex-wrap:wrap; }
.sv-lien { color:var(--paper); font-weight:600; text-underline-offset:4px; }
.sv-heros h1 .sv-accent { color:var(--ember); }
.sv-heros-texte { animation:sv-monte 0.7s ease both; }
@keyframes sv-monte { from { opacity:0; transform:translateY(14px); } to { opacity:1; transform:none; } }
.sv-niveau { width:100%; max-width:460px; justify-self:center; color:var(--paper); overflow:visible; }
.sv-niveau-corps { transform-box:fill-box; transform-origin:center; animation:sv-redresse 2.3s cubic-bezier(.3,1.25,.5,1) 0.15s both; }
@keyframes sv-redresse { 0% { transform:rotate(-5.5deg); } 70% { transform:rotate(1.4deg); } 100% { transform:rotate(0); } }
.sv-bulle { animation:sv-aplomb 2.3s cubic-bezier(.3,1.4,.5,1) 0.3s both; }
@keyframes sv-aplomb { 0% { transform:translateX(-128px); } 60% { transform:translateX(14px); } 100% { transform:translateX(0); } }
@media (prefers-reduced-motion: reduce) { .sv-bulle, .sv-niveau-corps, .sv-heros-texte { animation:none; } }

.sv-bande, .sv-heros { scroll-margin-top:72px; }
.sv-bande { padding:clamp(56px,8vw,96px) clamp(16px,6vw,80px); border-top:1px solid var(--sand); }
.sv-cadre { max-width:1080px; margin:0 auto; }
.sv-bande h2 { font-size:clamp(28px,3.6vw,42px); margin-bottom:28px; }
.sv-repere { text-transform:uppercase; letter-spacing:2px; font-size:12px; font-weight:700; color:var(--ember-fonce); margin:0 0 10px; }
.sv-cote { font-family:'JetBrains Mono',monospace; font-size:12.5px; font-weight:600; color:var(--ember-fonce); letter-spacing:1px; }

.sv-signes ul { list-style:none; padding:0; margin:0; display:grid; grid-template-columns:1fr 1fr; gap:14px 40px; }
.sv-signes li { position:relative; padding-left:30px; font-size:17px; }
.sv-signes li::before { content:""; position:absolute; left:0; top:11px; width:16px; height:2px; background:var(--ember); }
.sv-relance { margin:30px 0 0; font-family:'Fraunces',serif; font-size:20px; color:var(--sage-fonce); }

.sv-plan { display:grid; grid-template-columns:repeat(4,1fr); gap:1px; background:var(--sand); border:1px solid var(--sand); }
.sv-plan article { background:var(--paper); padding:24px 20px 26px; }
.sv-plan h3 { font-size:21px; margin:8px 0 8px; }
.sv-plan p { margin:0; color:var(--gris); font-size:14.5px; }
.sv-offre { margin-top:28px; padding:24px 26px; border:1px dashed var(--sage); border-radius:4px; background:rgba(107,143,113,0.07); }
.sv-offre .sv-repere { color:var(--sage-fonce); }
.sv-offre h3 { font-size:22px; margin-bottom:6px; }
.sv-offre p:last-child { margin:0; color:var(--gris); }

.sv-sombre { background:var(--ink); color:var(--paper); border-top:none; }
.sv-sombre .sv-repere { color:var(--sage-clair); }
.sv-publics { display:grid; grid-template-columns:1fr 1fr; gap:24px; }
.sv-publics article { border:1px solid rgba(246,244,239,0.16); border-top:4px solid var(--ember); padding:28px 26px; border-radius:4px; }
.sv-publics article.sv-solo { border-top-color:var(--sage); }
.sv-publics h3 { font-size:26px; margin-bottom:12px; }
.sv-publics p { color:rgba(246,244,239,0.85); margin:0 0 14px; }
.sv-publics .sv-precision { margin:0; font-weight:600; color:var(--paper); font-size:14.5px; }

.sv-etapes { list-style:none; padding:0; margin:0; display:grid; grid-template-columns:repeat(4,1fr); gap:0; counter-reset:none; }
.sv-etapes li { position:relative; padding:22px 22px 0 0; border-top:2px solid var(--ink); }
.sv-etapes li::before { content:""; position:absolute; top:-7px; left:0; width:12px; height:12px; border-radius:50%; background:var(--ember); }
.sv-etapes h3 { font-size:22px; margin:6px 0 8px; }
.sv-etapes p { margin:0; color:var(--gris); font-size:14.5px; }
.sv-espace-note { margin:36px 0 0; padding:16px 20px; background:var(--sand); border-radius:4px; font-size:15px; }

.sv-change-intro { max-width:62ch; color:var(--gris); font-size:16px; margin:0 0 26px; }
.sv-change { display:grid; grid-template-columns:1fr 1fr; gap:1px; background:var(--sand); border:1px solid var(--sand); }
.sv-change article { background:var(--paper); padding:22px 22px 24px; }
.sv-change .av { margin:0 0 12px; color:var(--gris); font-size:14px; text-decoration:line-through; text-decoration-color:var(--ember); text-decoration-thickness:1.5px; }
.sv-change .ap { margin:0; font-size:16px; font-weight:600; position:relative; padding-left:28px; line-height:1.45; }
.sv-change .ap::before { content:"→"; position:absolute; left:0; top:0; color:var(--sage-fonce); font-weight:700; }

.sv-faq { max-width:800px; border-top:1px solid var(--sand); }
.sv-faq details { border-bottom:1px solid var(--sand); }
.sv-faq summary { list-style:none; cursor:pointer; display:flex; align-items:center; gap:16px; padding:18px 4px;
  font-family:'Fraunces',serif; font-size:19px; font-weight:600; color:var(--ink); }
.sv-faq summary::-webkit-details-marker { display:none; }
.sv-faq summary::after { content:"+"; margin-left:auto; font-family:'Inter',sans-serif; font-size:24px; font-weight:400;
  color:var(--ember-fonce); line-height:1; transition:transform 0.2s; }
.sv-faq details[open] summary::after { content:"\\2212"; }
.sv-faq summary:hover { color:var(--ember-fonce); }
.sv-faq details > p { margin:0; padding:0 4px 20px; color:var(--gris); font-size:15.5px; max-width:68ch; }

.sv-confiance { background:rgba(107,143,113,0.1); }
.sv-confiance-grille { display:grid; grid-template-columns:1fr 1fr; gap:40px; align-items:center; }
.sv-confiance h2 { margin:0; }
.sv-confiance p { margin:0; font-size:17px; color:var(--gris); }
.sv-confiance-lien { display:inline-block; margin-top:14px; }

.sv-diag { display:grid; grid-template-columns:0.9fr 1.1fr; gap:48px; align-items:start; }
.sv-diag > div:first-child > p { color:rgba(246,244,239,0.85); }
.sv-contact { display:flex; gap:16px; align-items:center; flex-wrap:wrap; margin-top:20px; }

.sv-form { background:var(--paper); color:var(--ink); border-radius:6px; padding:26px; display:flex; flex-direction:column; gap:18px; }
.sv-form fieldset { border:none; padding:0; margin:0; }
.sv-form legend { font-weight:600; font-size:14px; margin-bottom:8px; padding:0; }
.sv-profil { display:flex; flex-wrap:wrap; gap:10px; }
.sv-profil legend { width:100%; }
.sv-profil label, .sv-domaines label { display:inline-flex; align-items:center; gap:8px; border:1px solid #C9C0AE; border-radius:999px; padding:8px 14px; font-size:14px; cursor:pointer; background:#fff; }
.sv-profil label.on { border-color:var(--ember-fonce); background:rgba(226,113,29,0.12); font-weight:600; }
.sv-profil label.solo.on { border-color:var(--sage-fonce); background:rgba(107,143,113,0.16); }
.sv-domaines label.on { border-color:var(--ink); background:var(--ink); color:var(--paper); }
.sv-profil input, .sv-domaines input { accent-color:var(--ember-fonce); margin:0; }
.sv-domaines > div { display:flex; flex-wrap:wrap; gap:8px; }
.sv-note-solo { margin:-6px 0 0; font-size:13.5px; color:var(--sage-fonce); font-weight:600; }
.sv-champs { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
.sv-form label > span { display:block; font-size:13px; font-weight:600; margin-bottom:5px; }
.sv-form input[type=text], .sv-form input:not([type]), .sv-form input[type=tel], .sv-form input[type=email], .sv-form textarea {
  width:100%; padding:11px 12px; border:1px solid #B9B09D; border-radius:8px; background:#fff; color:var(--ink); font:15px 'Inter',sans-serif; }
.sv-form textarea { resize:vertical; }
.sv-piege { position:absolute !important; left:-10000px; width:1px; height:1px; overflow:hidden; }
.sv-consent { display:flex; gap:10px; align-items:flex-start; font-size:13.5px; color:var(--gris); }
.sv-consent input { margin-top:3px; accent-color:var(--ember-fonce); }
.sv-erreur { margin:0; padding:10px 12px; border-radius:8px; background:#F7E1D9; color:#8A2E12; font-size:14px; font-weight:600; }
.sv-form .sv-btn { align-self:flex-start; }
.sv-merci { align-items:flex-start; }
.sv-merci-coche { width:44px; height:44px; border-radius:50%; background:var(--sage); color:#fff; display:grid; place-items:center; font-size:22px; font-weight:700; }
.sv-merci h3 { font-size:26px; }
.sv-merci p { margin:0; color:var(--gris); }

.sv-pied { background:var(--ink); color:rgba(246,244,239,0.78); padding:40px clamp(16px,6vw,80px) 30px; text-align:center; font-size:14px; }
.sv-pied img { width:200px; height:60px; object-fit:contain; }
.sv-pied nav { display:flex; justify-content:center; flex-wrap:wrap; gap:22px; margin:16px 0; }
.sv-pied a { color:var(--paper); }
.sv-copyright { font-size:12.5px; margin:0; }

@media (max-width: 900px) {
  .sv-heros, .sv-diag, .sv-confiance-grille, .sv-publics, .sv-change { grid-template-columns:1fr; }
  .sv-plan, .sv-etapes { grid-template-columns:1fr 1fr; }
  .sv-etapes { row-gap:30px; }
  .sv-nav-bureau, .sv-espace-bureau { display:none; }
  .sv-menu-bouton { display:inline-flex; }
  .sv-menu-mobile { display:flex; flex-direction:column; position:absolute; top:100%; left:0; right:0;
    background:var(--ink); border-bottom:1px solid rgba(246,244,239,0.12); box-shadow:0 12px 26px rgba(0,0,0,0.3);
    padding:6px clamp(16px,4vw,48px) 14px; }
  .sv-menu-mobile a { padding:13px 4px; text-decoration:none; color:rgba(246,244,239,0.85); font-size:16px;
    border-bottom:1px solid rgba(246,244,239,0.08); }
  .sv-menu-mobile a:last-child { border-bottom:none; }
  .sv-menu-espace { color:var(--ember); font-weight:700; }
}
@media (max-width: 560px) {
  .sv-plan, .sv-etapes, .sv-signes ul, .sv-champs { grid-template-columns:1fr; }
  .sv-marque img { width:140px; height:44px; }
  .sv-form { padding:18px; }
}
`;
