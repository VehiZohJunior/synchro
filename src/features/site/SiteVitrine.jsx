import { useState } from "react";
import { LOGO_SRC } from "../../assets/logo";
import { DemandeForm } from "./DemandeForm";
import { CONTACT, DOMAINES, OFFRE_LEADERSHIP, SIGNES, ETAPES, RESULTATS, FAQ } from "./contenu";
import { CSS_VITRINE } from "./vitrineStyles";

// Le niveau à bulle : l'image du cabinet (remettre une activité d'aplomb).
// Il se redresse (sv-redresse), puis la bulle revient au centre (sv-bulle).
function NiveauABulle() {
  return (
    <svg className="sv-niveau" viewBox="0 0 440 150" role="img" aria-label="Un niveau à bulle qui se redresse, la bulle revenant au centre">
      <g className="sv-niveau-corps">
        <rect x="8" y="50" width="424" height="60" rx="14" fill="rgba(246,244,239,0.04)" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" />
        {Array.from({ length: 13 }, (_, i) => 40 + i * 30).map((x, i) => (
          <line key={x} x1={x} y1="50" x2={x} y2={i % 3 === 0 ? 64 : 58} stroke="currentColor" strokeOpacity="0.32" strokeWidth="1.5" />
        ))}
        <rect x="168" y="62" width="104" height="36" rx="18" fill="rgba(107,143,113,0.18)" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.5" />
        <line x1="206" y1="60" x2="206" y2="100" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.5" />
        <line x1="234" y1="60" x2="234" y2="100" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.5" />
        <ellipse className="sv-bulle" cx="220" cy="80" rx="13" ry="11" fill="#E2711D" />
      </g>
    </svg>
  );
}

function lienWhatsApp(numero) {
  return "https://wa.me/" + numero.replace(/[^\d]/g, "");
}

const LIENS_NAV = [
  { href: "#domaines", texte: "Domaines" },
  { href: "#pour-qui", texte: "Pour qui" },
  { href: "#methode", texte: "Méthode" },
  { href: "#diagnostic", texte: "Diagnostic" },
];

export function SiteVitrine() {
  const contactVisible = CONTACT.whatsapp || CONTACT.email;
  const [menuOuvert, setMenuOuvert] = useState(false);
  const fermer = () => setMenuOuvert(false);
  return (
    <div className="sv">
      <style>{CSS_VITRINE}</style>
      <a className="sv-saut" href="#contenu">Aller au contenu</a>

      <header className="sv-entete">
        <a href="/" className="sv-marque" aria-label="SYNCHRO, accueil">
          <img src={LOGO_SRC} alt="SYNCHRO" />
        </a>
        <nav className="sv-nav-bureau" aria-label="Navigation du site">
          {LIENS_NAV.map((l) => (
            <a key={l.href} href={l.href}>{l.texte}</a>
          ))}
        </nav>
        <a href="/espace" className="sv-btn sv-btn-clair sv-espace-bureau">Espace client</a>
        <button
          type="button"
          className="sv-menu-bouton"
          aria-expanded={menuOuvert}
          aria-controls="sv-menu-mobile"
          onClick={() => setMenuOuvert((o) => !o)}
        >
          <span className="sv-sr">{menuOuvert ? "Fermer le menu" : "Ouvrir le menu"}</span>
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            {menuOuvert ? (
              <>
                <line x1="4" y1="4" x2="18" y2="18" />
                <line x1="18" y1="4" x2="4" y2="18" />
              </>
            ) : (
              <>
                <line x1="3" y1="6" x2="19" y2="6" />
                <line x1="3" y1="11" x2="19" y2="11" />
                <line x1="3" y1="16" x2="19" y2="16" />
              </>
            )}
          </svg>
        </button>
        {menuOuvert && (
          <div id="sv-menu-mobile" className="sv-menu-mobile">
            {LIENS_NAV.map((l) => (
              <a key={l.href} href={l.href} onClick={fermer}>{l.texte}</a>
            ))}
            <a href="/espace" className="sv-menu-espace" onClick={fermer}>Espace client</a>
          </div>
        )}
      </header>

      <main id="contenu">
        <section className="sv-heros">
          <div className="sv-heros-texte">
            <p className="sv-surtitre">Cabinet de structuration, d'organisation, de planification et de productivité</p>
            <h1>Remettre votre activité <span className="sv-accent">d'aplomb</span>.</h1>
            <p className="sv-chapeau">
              Pour les entreprises qui peinent à s'organiser, et pour les entrepreneurs qui veulent retomber sur leurs deux pieds.
              Nous trouvons les solutions avec vous, puis nous vous accompagnons jusqu'aux résultats.
            </p>
            <div className="sv-actions">
              <a href="#diagnostic" className="sv-btn">Demander un diagnostic</a>
              <a href="#pour-qui" className="sv-lien">Entreprise ou entrepreneur solo ? →</a>
            </div>
          </div>
          <NiveauABulle />
        </section>

        <section className="sv-bande sv-signes" aria-labelledby="t-signes">
          <div className="sv-cadre">
            <h2 id="t-signes">Vous vous reconnaissez ?</h2>
            <ul>
              {SIGNES.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <p className="sv-relance">Ce n'est pas une fatalité. C'est un problème de structure, et une structure se répare.</p>
          </div>
        </section>

        <section id="domaines" className="sv-bande" aria-labelledby="t-domaines">
          <div className="sv-cadre">
            <p className="sv-repere">Plan d'intervention</p>
            <h2 id="t-domaines">Là où nous intervenons</h2>
            <div className="sv-plan">
              {DOMAINES.map((d, i) => (
                <article key={d.key}>
                  <span className="sv-cote">{String(i + 1).padStart(2, "0")}</span>
                  <h3>{d.titre}</h3>
                  <p>{d.texte}</p>
                </article>
              ))}
            </div>
            <aside className="sv-offre">
              <div>
                <p className="sv-repere">Offre complémentaire</p>
                <h3>{OFFRE_LEADERSHIP.titre}</h3>
                <p>{OFFRE_LEADERSHIP.texte}</p>
              </div>
            </aside>
          </div>
        </section>

        <section id="pour-qui" className="sv-bande sv-sombre" aria-labelledby="t-pourqui">
          <div className="sv-cadre">
            <p className="sv-repere">Deux façons d'être accompagné</p>
            <h2 id="t-pourqui">Pour qui ?</h2>
            <div className="sv-publics">
              <article>
                <h3>Entreprise</h3>
                <p>
                  Votre entreprise a du mal avec son organisation, son fonctionnement, ses chiffres ou traverse une période difficile.
                  Nous travaillons avec le dirigeant : diagnostic de l'entreprise, plan d'action, suivi régulier jusqu'aux résultats.
                </p>
                <p className="sv-precision">Interlocuteur : le dirigeant.</p>
              </article>
              <article className="sv-solo">
                <h3>Entrepreneur solo</h3>
                <p>
                  Vous voulez vous remettre sur pied, retrouver une méthode et un cap, sans faire entrer votre entreprise dans la démarche.
                  Le suivi est personnel : il se passe entre vous et votre consultant.
                </p>
                <p className="sv-precision">Confidentiel : aucun nom d'entreprise demandé.</p>
              </article>
            </div>
          </div>
        </section>

        <section id="methode" className="sv-bande" aria-labelledby="t-methode">
          <div className="sv-cadre">
            <p className="sv-repere">Méthode</p>
            <h2 id="t-methode">Quatre étapes, du constat aux résultats</h2>
            <ol className="sv-etapes">
              {ETAPES.map((e) => (
                <li key={e.n}>
                  <span className="sv-cote">{e.n}</span>
                  <h3>{e.titre}</h3>
                  <p>{e.texte}</p>
                </li>
              ))}
            </ol>
            <p className="sv-espace-note">
              Entre les séances, chaque client dispose de son <strong>Espace client</strong> pour suivre ses actions et ses progrès.
            </p>
          </div>
        </section>

        <section id="resultats" className="sv-bande" aria-labelledby="t-change">
          <div className="sv-cadre">
            <p className="sv-repere">Ce que vous y gagnez</p>
            <h2 id="t-change">Ce que ça change, concrètement</h2>
            <p className="sv-change-intro">
              Voici le genre de changements que nous visons ensemble — l'inverse, point par point, de ce qui vous bloque aujourd'hui.
            </p>
            <div className="sv-change">
              {RESULTATS.map((r) => (
                <article key={r.apres}>
                  <p className="av">{r.avant}</p>
                  <p className="ap">{r.apres}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="sv-bande sv-confiance" aria-labelledby="t-confiance">
          <div className="sv-cadre sv-confiance-grille">
            <h2 id="t-confiance">Ce que vous nous confiez reste entre nous.</h2>
            <div>
              <p>
                Chaque client ne voit que son propre espace. Vos informations servent uniquement à votre accompagnement :
                elles ne sont ni vendues, ni utilisées pour de la publicité.
              </p>
              <a href="/confidentialite" className="sv-lien sv-confiance-lien">Lire notre page Confidentialité →</a>
            </div>
          </div>
        </section>

        <section id="faq" className="sv-bande" aria-labelledby="t-faq">
          <div className="sv-cadre">
            <p className="sv-repere">Vos questions</p>
            <h2 id="t-faq">Questions fréquentes</h2>
            <div className="sv-faq">
              {FAQ.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}</summary>
                  <p>{f.r}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="diagnostic" className="sv-bande sv-sombre" aria-labelledby="t-diagnostic">
          <div className="sv-cadre sv-diag">
            <div>
              <p className="sv-repere">Premier pas</p>
              <h2 id="t-diagnostic">Demander un diagnostic</h2>
              <p>
                Décrivez votre situation en quelques lignes. Un consultant SYNCHRO vous recontacte pour un premier échange,
                afin de comprendre ce qui bloque et de voir comment nous pouvons vous aider.
              </p>
              {contactVisible && (
                <div className="sv-contact">
                  {CONTACT.whatsapp && (
                    <a className="sv-btn sv-btn-clair" href={lienWhatsApp(CONTACT.whatsapp)} target="_blank" rel="noopener noreferrer">
                      Écrire sur WhatsApp
                    </a>
                  )}
                  {CONTACT.email && <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>}
                </div>
              )}
            </div>
            <DemandeForm />
          </div>
        </section>
      </main>

      <footer className="sv-pied">
        <img src={LOGO_SRC} alt="" />
        <p>Cabinet de structuration, d'organisation, de planification et de productivité.</p>
        <nav aria-label="Liens utiles">
          <a href="/espace">Espace client</a>
          <a href="/confidentialite">Confidentialité</a>
        </nav>
        <p className="sv-copyright">© {new Date().getFullYear()} SYNCHRO</p>
      </footer>
    </div>
  );
}
