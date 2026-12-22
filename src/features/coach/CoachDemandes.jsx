import { useEffect, useState } from "react";
import { TOKENS, inputStyle, primaryBtn, secondaryBtn, ghostIconBtn } from "../../styles/tokens";
import { SectionHeader, EmptyState, ErrorNote } from "../../components/Shared";
import { fetchDemandes, updateDemande, removeDemande } from "../../lib/demandesApi";
import { DOMAINES, OFFRE_LEADERSHIP } from "../site/contenu";

const LIBELLE_DOMAINE = Object.fromEntries([...DOMAINES, OFFRE_LEADERSHIP].map((d) => [d.key, d.titre]));
const STATUTS = [
  { key: "nouvelle", label: "Nouvelle", color: TOKENS.ember },
  { key: "contactee", label: "Contactée", color: "#7FA7C9" },
  { key: "accompagnee", label: "Accompagnée", color: TOKENS.sageText },
  { key: "classee", label: "Classée", color: "rgba(246,244,239,0.62)" },
];
const statutInfo = (k) => STATUTS.find((s) => s.key === k) || STATUTS[0];

function dateCourte(iso) {
  return new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
const chiffres = (tel) => tel.replace(/[^\d]/g, "");

function Demande({ d, onChange, onRemove, onCreerDossier }) {
  const [note, setNote] = useState(d.note);
  const [erreur, setErreur] = useState("");
  const st = statutInfo(d.statut);

  async function patch(p) {
    setErreur("");
    try {
      onChange(await updateDemande(d.id, p));
    } catch (e) {
      setErreur(e.message);
    }
  }

  return (
    <article style={{ background: TOKENS.cardDark, borderRadius: 14, padding: "18px 20px", borderLeft: `4px solid ${st.color}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
        <div>
          <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, color: d.profil === "solo" ? TOKENS.sageText : TOKENS.ember }}>
            {d.profil === "solo" ? "Entrepreneur solo · confidentiel" : "Entreprise"}
          </span>
          <h3 style={{ fontFamily: "'Fraunces', serif", fontSize: 19, color: TOKENS.paper, margin: "4px 0 2px" }}>{d.nom}</h3>
          {d.profil === "entreprise" && (
            <div style={{ fontSize: 13.5, color: "rgba(246,244,239,0.8)" }}>
              {d.entreprise}
              {d.fonction && ` · ${d.fonction}`}
            </div>
          )}
        </div>
        <div style={{ fontSize: 12, color: "rgba(246,244,239,0.62)" }}>Reçue le {dateCourte(d.created_at)}</div>
      </div>

      {d.domaines.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
          {d.domaines.map((k) => (
            <span key={k} style={{ fontSize: 12, padding: "3px 10px", borderRadius: 999, background: "rgba(246,244,239,0.08)", color: TOKENS.paper }}>
              {LIBELLE_DOMAINE[k] || k}
            </span>
          ))}
        </div>
      )}
      {d.message && <p style={{ margin: "12px 0 0", fontSize: 14, color: "rgba(246,244,239,0.88)", whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{d.message}</p>}

      <div className="synchro-row-actions" style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap", alignItems: "center" }}>
        {d.telephone && (
          <>
            <a href={`https://wa.me/${chiffres(d.telephone)}`} target="_blank" rel="noopener noreferrer" style={{ ...secondaryBtn, padding: "7px 14px", fontSize: 12.5, textDecoration: "none" }}>
              WhatsApp
            </a>
            <a href={`tel:${d.telephone.replace(/\s/g, "")}`} style={{ ...secondaryBtn, padding: "7px 14px", fontSize: 12.5, textDecoration: "none" }}>
              Appeler {d.telephone}
            </a>
          </>
        )}
        {d.email && (
          <a href={`mailto:${d.email}`} style={{ ...secondaryBtn, padding: "7px 14px", fontSize: 12.5, textDecoration: "none" }}>
            {d.email}
          </a>
        )}
        <label style={{ marginLeft: "auto", fontSize: 12.5, color: "rgba(246,244,239,0.72)", display: "flex", gap: 8, alignItems: "center" }}>
          Statut
          <select value={d.statut} onChange={(e) => patch({ statut: e.target.value })} style={{ ...inputStyle, flex: "none", padding: "7px 10px", fontSize: 12.5 }}>
            {STATUTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => note !== d.note && patch({ note })}
        rows={2}
        maxLength={4000}
        placeholder="Note interne (visible seulement par le cabinet) : appel prévu, besoins repérés…"
        aria-label={`Note interne sur la demande de ${d.nom}`}
        style={{ ...inputStyle, width: "100%", marginTop: 12, resize: "vertical", fontSize: 13 }}
      />
      <ErrorNote text={erreur} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 8, flexWrap: "wrap" }}>
        {d.statut !== "accompagnee" ? (
          <button onClick={() => onCreerDossier(d)} style={{ ...primaryBtn(TOKENS.sage), padding: "8px 14px", fontSize: 12.5 }}>
            Créer le dossier client →
          </button>
        ) : (
          <span style={{ fontSize: 12.5, color: TOKENS.sageText }}>Dossier client ouvert</span>
        )}
        <button
          onClick={async () => {
            if (!window.confirm(`Supprimer définitivement la demande de ${d.nom} ? Cette action ne peut pas être annulée.`)) return;
            try {
              await removeDemande(d.id);
              onRemove(d.id);
            } catch (e) {
              setErreur(e.message);
            }
          }}
          style={{ ...ghostIconBtn, fontSize: 12 }}
        >
          Supprimer
        </button>
      </div>
    </article>
  );
}

// Console du cabinet : demandes de diagnostic reçues depuis le site public.
export function CoachDemandes({ onCount, onCreerDossier }) {
  const [demandes, setDemandes] = useState(null);
  const [filtre, setFiltre] = useState("actives");
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    fetchDemandes()
      .then(setDemandes)
      .catch((e) => setErreur(e.message));
  }, []);
  useEffect(() => {
    if (demandes) onCount?.(demandes.filter((d) => d.statut === "nouvelle").length);
  }, [demandes, onCount]);

  const visibles = (demandes || []).filter((d) => (filtre === "actives" ? d.statut !== "classee" : d.statut === filtre));

  return (
    <div>
      <SectionHeader eyebrow="Cabinet" title="Demandes de diagnostic" subtitle="Les demandes envoyées depuis le site SYNCHRO. Recontactez, puis changez le statut." />
      <ErrorNote text={erreur} />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 18 }} role="tablist" aria-label="Filtrer les demandes">
        {[{ key: "actives", label: "À traiter" }, ...STATUTS].map((f) => (
          <button
            key={f.key}
            role="tab"
            aria-selected={filtre === f.key}
            onClick={() => setFiltre(f.key)}
            style={{
              ...secondaryBtn,
              padding: "6px 14px",
              fontSize: 12.5,
              background: filtre === f.key ? "rgba(226,113,29,0.15)" : "transparent",
              borderColor: filtre === f.key ? TOKENS.ember : "rgba(255,255,255,0.15)",
            }}
          >
            {f.label}
            {demandes && ` (${(f.key === "actives" ? demandes.filter((d) => d.statut !== "classee") : demandes.filter((d) => d.statut === f.key)).length})`}
          </button>
        ))}
      </div>
      {!demandes && !erreur && <div style={{ color: "rgba(246,244,239,0.62)" }}>Chargement…</div>}
      {demandes && visibles.length === 0 && <EmptyState text="Aucune demande ici pour le moment." />}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {visibles.map((d) => (
          <Demande onCreerDossier={onCreerDossier}
            key={d.id}
            d={d}
            onChange={(nd) => setDemandes((all) => all.map((x) => (x.id === nd.id ? nd : x)))}
            onRemove={(id) => setDemandes((all) => all.filter((x) => x.id !== id))}
          />
        ))}
      </div>
    </div>
  );
}
