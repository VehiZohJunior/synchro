// Test des calculs de « Ma comptabilité » (shared/compta.js) : fonctions pures, aucun serveur requis.
// Usage : node tests/compta-calculs.mjs    (ou npm run test:compta)
// Invariants : mois = somme des semaines, trimestre = somme des mois, année = somme des trimestres
// = somme des jours ; transferts jamais comptés ; argent disponible, restes à payer, nature des charges.
import { periode, sousPeriodes, calculerBilan, plusJours, nettoyerCharge, resteEngagement } from "../shared/compta.js";

let ok = 0, ko = 0;
const check = (n, c, extra = "") => { if (c) ok++; else { ko++; console.log("  ✗", n, extra); } };

// 1) Données synthétiques : un mouvement par jour sur 2026, montants variés, moyens/catégories tournants.
const moyens = ["especes", "mobile_money", "banque"];
const mouvements = [];
let d = "2026-01-01";
let i = 0;
while (d <= "2026-12-31") {
  const sens = i % 3 === 0 ? "sortie" : "entree";
  mouvements.push({ id: `m${i}`, created_at: d, valeurs: { date: d, sens, montant: (i % 7) * 1000 + 500, libelle: "x", moyen: moyens[i % 3], moyen_vers: "", categorie: sens === "entree" ? "Ventes" : "Transport", lien_id: "" } });
  // un transfert de temps en temps (ne doit jamais compter dans entrées/sorties)
  if (i % 11 === 0) mouvements.push({ id: `t${i}`, created_at: d, valeurs: { date: d, sens: "transfert", montant: 9999, libelle: "", moyen: "especes", moyen_vers: "banque", categorie: "", lien_id: "" } });
  d = plusJours(d, 1);
  i++;
}
const data = { depart: { date: "2026-01-01", especes: 100000, mobile_money: 0, banque: 0 }, mouvements, engagements: [], opportunites: [] };

const somme = (list, champ) => list.reduce((s, p) => { const b = calculerBilan(data, p.debut, p.fin); return s + b[champ]; }, 0);

// 2) Invariant : un mois = la somme de ses semaines (coupées au mois).
for (const mois of ["2026-01-15", "2026-02-15", "2026-03-15", "2026-06-15", "2026-11-15", "2026-12-15"]) {
  const p = periode("mois", mois);
  const bm = calculerBilan(data, p.debut, p.fin);
  const semaines = sousPeriodes(p);
  check(`mois=somme semaines entrées (${p.libelle})`, bm.entrees === somme(semaines, "entrees"), `${bm.entrees} vs ${somme(semaines, "entrees")}`);
  check(`mois=somme semaines sorties (${p.libelle})`, bm.sorties === somme(semaines, "sorties"));
  // couverture : les semaines partitionnent le mois sans trou ni recouvrement
  let cur = p.debut;
  let contigu = true;
  for (const s of semaines) { if (s.debut !== cur) contigu = false; cur = plusJours(s.fin, 1); }
  check(`semaines contiguës et couvrantes (${p.libelle})`, contigu && cur === plusJours(p.fin, 1), `fin attendue ${plusJours(p.fin,1)}, obtenue ${cur}`);
}

// 3) Invariant : un trimestre = la somme de ses 3 mois.
for (const t of ["2026-02-10", "2026-05-10", "2026-08-10", "2026-11-10"]) {
  const p = periode("trimestre", t);
  const bt = calculerBilan(data, p.debut, p.fin);
  const mois = sousPeriodes(p);
  check(`trimestre a 3 mois (${p.libelle})`, mois.length === 3, `${mois.length}`);
  check(`trimestre=somme mois entrées (${p.libelle})`, bt.entrees === somme(mois, "entrees"));
  check(`trimestre=somme mois sorties (${p.libelle})`, bt.sorties === somme(mois, "sorties"));
}

// 4) Invariant : l'année = la somme de ses 4 trimestres, et = la somme de tous les jours.
{
  const p = periode("annee", "2026-07-01");
  const ba = calculerBilan(data, p.debut, p.fin);
  const trimestres = sousPeriodes(p);
  check("année a 4 trimestres", trimestres.length === 4);
  check("année=somme trimestres entrées", ba.entrees === somme(trimestres, "entrees"));
  check("année=somme trimestres sorties", ba.sorties === somme(trimestres, "sorties"));
  // somme jour par jour
  let je = 0, js = 0, dd = "2026-01-01";
  while (dd <= "2026-12-31") { const b = calculerBilan(data, dd, dd); je += b.entrees; js += b.sorties; dd = plusJours(dd, 1); }
  check("année=somme des jours entrées", ba.entrees === je, `${ba.entrees} vs ${je}`);
  check("année=somme des jours sorties", ba.sorties === js);
  // les transferts ne comptent jamais
  check("transferts ignorés dans le résultat", ba.resultat === je - js);
}

// 5) Argent disponible : départ + entrées - sorties sur l'année (les transferts s'annulent au total).
{
  const p = periode("annee", "2026-07-01");
  const ba = calculerBilan(data, p.debut, p.fin);
  const attendu = 100000 + ba.entrees - ba.sorties;
  check("disponible total = départ + entrées - sorties", ba.disponible.total === attendu, `${ba.disponible.total} vs ${attendu}`);
}

// 6) resteEngagement : paiements partiels, et date limite respectée.
{
  const eng = { id: "e1", valeurs: { type: "creance", montant: 100000 } };
  const mvts = [
    { id: "p1", valeurs: { lien_id: "e1", montant: 30000, date: "2026-03-01" } },
    { id: "p2", valeurs: { lien_id: "e1", montant: 50000, date: "2026-06-01" } },
  ];
  check("reste après 1 paiement (au 01/04)", resteEngagement(eng, mvts, "2026-04-01").reste === 70000);
  check("reste après 2 paiements", resteEngagement(eng, mvts).reste === 20000);
  check("jamais négatif", resteEngagement({ id: "e2", valeurs: { montant: 10000 } }, [{ id: "p", valeurs: { lien_id: "e2", montant: 99999, date: "2026-01-01" } }]).reste === 0);
}

// 7) nettoyerCharge : nature par défaut = personnelle ; nature invalide refusée.
{
  check("charge sans nature → personnelle", nettoyerCharge({ categorie: "Loyer", montant: 50000 }).nature === "personnelle");
  check("charge entreprise conservée", nettoyerCharge({ nature: "entreprise", categorie: "Salaires", montant: 1 }).nature === "entreprise");
  let refuse = false;
  try { nettoyerCharge({ nature: "autre", categorie: "x", montant: 1 }); } catch { refuse = true; }
  check("nature invalide refusée", refuse);
}

console.log(`\nVérif calculs compta : ${ok} réussis, ${ko} échecs`);
process.exit(ko ? 1 : 0);
