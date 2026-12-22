// SYNCHRO — module Parcours (API).
// Remplace les règles d'accès (RLS) et les 4 fonctions SQL de la version Supabase :
//   pc_rejoindre_cohorte  -> POST /api/pc/rejoindre
//   pc_calculer_resultat  -> POST /api/pc/passations/:id/calculer
//   pc_soumettre_niveau   -> POST /api/pc/inscriptions/:id/niveaux/:niveau/soumettre
//   pc_decider_validation -> POST /api/pc/validations/:id/decider
//   pc_verifier_attestation -> GET /api/verifier/:code (public)
//
// Règles de confidentialité :
//  - le journal (réflexions) n'est servi qu'au client concerné, jamais à son coach ;
//  - un coach ne voit que les inscriptions de SES cohortes ;
//  - un client ne voit que SES inscriptions et ne peut pas valider un niveau ;
//  - la bonne réponse d'un quiz n'est révélée qu'après la réponse du client.

const parse = (text, fallback = null) => {
  try {
    return text == null ? fallback : JSON.parse(text);
  } catch {
    return fallback;
  }
};

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function generateCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

export async function handleParcours({ request, env, auth, url, path, method, h }) {
  const { HttpError, json, readBody, str, requireAuth, requireCoach, nowIso, clientIp, throttleCheck, throttleFail } = h;
  const DB = env.DB;

  /* ------------------------------ accès ------------------------------ */

  // Renvoie l'inscription avec son rôle d'accès : "self" (le client) ou "coach" (coach de la cohorte).
  async function inscription(id) {
    requireAuth(auth);
    const row = await DB.prepare(
      `select i.id, i.client_id, i.cohorte_id, i.nom_affiche, i.created_at, c.coach_id, c.parcours_id, c.nom as cohorte_nom, c.code_acces
         from pc_inscriptions i join pc_cohortes c on c.id = i.cohorte_id where i.id = ?`
    )
      .bind(id)
      .first();
    if (!row) throw new HttpError(404, "Inscription introuvable.");
    if (auth.role === "client" && row.client_id === auth.id) return { ...row, acces: "self" };
    if (auth.role === "coach" && row.coach_id === auth.id) return { ...row, acces: "coach" };
    throw new HttpError(404, "Inscription introuvable.");
  }
  async function inscriptionClient(id) {
    const ins = await inscription(id);
    if (ins.acces !== "self") throw new HttpError(403, "Cette action est réservée au client.");
    return ins;
  }

  async function passation(id) {
    const p = await DB.prepare("select id, inscription_id, questionnaire_id, version, debut, fin from pc_passations where id = ?").bind(id).first();
    if (!p) throw new HttpError(404, "Passation introuvable.");
    const ins = await inscription(p.inscription_id);
    if (ins.acces !== "self") throw new HttpError(403, "Cette action est réservée au client.");
    return { p, ins };
  }

  // Une activité du parcours de l'inscription (sinon 404).
  async function activiteDuParcours(ins, activiteId) {
    const a = await DB.prepare(
      `select a.id, a.niveau_id, a.type, a.obligatoire, a.questionnaire_id
         from pc_activites a join pc_niveaux n on n.id = a.niveau_id
        where a.id = ? and n.parcours_id = ?`
    )
      .bind(activiteId, ins.parcours_id)
      .first();
    if (!a) throw new HttpError(404, "Activité introuvable.");
    return a;
  }

  /* ------------------------------ contenus ------------------------------ */

  async function questionnairesMeta(ids) {
    if (!ids.length) return {};
    const marks = ids.map(() => "?").join(",");
    const { results: qs } = await DB.prepare(`select * from pc_questionnaires where id in (${marks})`).bind(...ids).all();
    const { results: dims } = await DB.prepare(`select id, questionnaire_id, cle, nom, ordre, fiche_id from pc_dimensions where questionnaire_id in (${marks}) order by ordre`)
      .bind(...ids)
      .all();
    const { results: counts } = await DB.prepare(`select questionnaire_id, count(*) as n from pc_questions where questionnaire_id in (${marks}) group by questionnaire_id`)
      .bind(...ids)
      .all();
    const out = {};
    for (const q of qs) {
      out[q.id] = {
        id: q.id,
        titre: q.titre,
        type: q.type,
        version: q.version,
        description: q.description,
        consigne: q.consigne,
        echelle: parse(q.echelle),
        rendu: q.rendu,
        melanger_questions: !!q.melanger_questions,
        seuils: parse(q.seuils, {}),
        dimensions: dims.filter((d) => d.questionnaire_id === q.id).map(({ questionnaire_id, ...d }) => d),
        nb_questions: counts.find((c) => c.questionnaire_id === q.id)?.n || 0,
      };
    }
    return out;
  }

  async function listFiches() {
    const { results: familles } = await DB.prepare("select id, titre, module from pc_familles_styles order by id").all();
    const { results: fiches } = await DB.prepare("select * from pc_fiches_styles order by numero").all();
    return json(familles.map((f) => ({ ...f, fiches: fiches.filter((x) => x.famille_id === f.id) })));
  }

  // Dernier résultat de chaque questionnaire pour une inscription.
  async function derniersResultats(inscriptionId) {
    const { results } = await DB.prepare("select questionnaire_id, passation_id, scores, dominants, calcule_le from pc_resultats where inscription_id = ? order by calcule_le desc")
      .bind(inscriptionId)
      .all();
    const out = {};
    for (const r of results) {
      if (!out[r.questionnaire_id]) {
        out[r.questionnaire_id] = { passation_id: r.passation_id, scores: parse(r.scores, {}), dominants: parse(r.dominants, []), calcule_le: r.calcule_le };
      }
    }
    return out;
  }

  // État complet d'une inscription (SANS le journal).
  async function etat(ins) {
    const parcours = await DB.prepare("select id, titre, description from pc_parcours where id = ?").bind(ins.parcours_id).first();
    const { results: niveaux } = await DB.prepare("select id, numero, titre, sous_titre from pc_niveaux where parcours_id = ? order by numero").bind(ins.parcours_id).all();
    const { results: acts } = await DB.prepare(
      `select a.id, a.niveau_id, a.ordre, a.type, a.titre, a.info, a.obligatoire, a.questionnaire_id, a.contenu
         from pc_activites a join pc_niveaux n on n.id = a.niveau_id where n.parcours_id = ? order by n.numero, a.ordre`
    )
      .bind(ins.parcours_id)
      .all();
    const { results: prog } = await DB.prepare("select activite_id, fait_le from pc_progression where inscription_id = ?").bind(ins.id).all();
    const { results: vals } = await DB.prepare("select id, niveau_id, statut, commentaire, soumise_le, decidee_le from pc_validations where inscription_id = ?").bind(ins.id).all();
    const { results: ouvertes } = await DB.prepare(
      `select p.id, p.questionnaire_id, (select count(*) from pc_reponses_items r where r.passation_id = p.id) as nb_reponses
         from pc_passations p where p.inscription_id = ? and p.fin is null`
    )
      .bind(ins.id)
      .all();
    const att = await DB.prepare("select code_verification, delivree_le from pc_attestations where inscription_id = ?").bind(ins.id).first();
    const qIds = [...new Set(acts.map((a) => a.questionnaire_id).filter(Boolean))];

    const faites = new Set(prog.map((p) => p.activite_id));
    return {
      inscription: { id: ins.id, nom_affiche: ins.nom_affiche, cohorte_nom: ins.cohorte_nom, parcours_id: ins.parcours_id },
      parcours,
      niveaux: niveaux.map((n) => ({
        ...n,
        validation: vals.find((v) => v.niveau_id === n.id) || null,
        activites: acts
          .filter((a) => a.niveau_id === n.id)
          .map((a) => ({ ...a, obligatoire: !!a.obligatoire, contenu: parse(a.contenu, {}), fait: faites.has(a.id) })),
      })),
      questionnaires: await questionnairesMeta(qIds),
      resultats: await derniersResultats(ins.id),
      passations_ouvertes: ouvertes,
      attestation: att || null,
    };
  }

  /* ------------------------------ cohortes (coach) ------------------------------ */

  async function listCohortes() {
    requireCoach(auth);
    const { results } = await DB.prepare(
      `select c.id, c.nom, c.code_acces, c.parcours_id, c.created_at, p.titre as parcours_titre,
              (select count(*) from pc_inscriptions i where i.cohorte_id = c.id) as nb_inscrits
         from pc_cohortes c join pc_parcours p on p.id = c.parcours_id
        where c.coach_id = ? order by c.created_at desc`
    )
      .bind(auth.id)
      .all();
    return json(results);
  }

  function cleanCode(value) {
    const code = String(value || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{4,20}$/.test(code)) throw new HttpError(400, "Le code doit contenir 4 à 20 lettres ou chiffres (sans espace ni accent).");
    return code;
  }

  async function createCohorte() {
    requireCoach(auth);
    const body = await readBody(request);
    const nom = str(body.nom, "Le nom de la cohorte", { max: 100 });
    const parcours = await DB.prepare("select id, statut from pc_parcours where id = ?").bind(String(body.parcours_id || "")).first();
    if (!parcours || parcours.statut !== "publie") throw new HttpError(400, "Parcours indisponible.");
    let code = body.code_acces ? cleanCode(body.code_acces) : null;
    for (let tentative = 0; tentative < 5; tentative++) {
      const candidate = code || generateCode();
      const pris = await DB.prepare("select 1 as x from pc_cohortes where code_acces = ?").bind(candidate).first();
      if (!pris) {
        const id = crypto.randomUUID();
        await DB.prepare("insert into pc_cohortes (id, coach_id, parcours_id, nom, code_acces, created_at) values (?, ?, ?, ?, ?, ?)")
          .bind(id, auth.id, parcours.id, nom, candidate, nowIso())
          .run();
        return json({ id, nom, code_acces: candidate, parcours_id: parcours.id, nb_inscrits: 0 }, 201);
      }
      if (code) throw new HttpError(409, "Ce code est déjà utilisé. Choisissez-en un autre.");
    }
    throw new HttpError(500, "Impossible de générer un code. Réessayez.");
  }

  async function cohorteDuCoach(id) {
    requireCoach(auth);
    const c = await DB.prepare("select id, nom, code_acces, parcours_id from pc_cohortes where id = ? and coach_id = ?").bind(id, auth.id).first();
    if (!c) throw new HttpError(404, "Cohorte introuvable.");
    return c;
  }

  async function patchCohorte(id) {
    const c = await cohorteDuCoach(id);
    const body = await readBody(request);
    const nom = "nom" in body ? str(body.nom, "Le nom de la cohorte", { max: 100 }) : c.nom;
    const code = "code_acces" in body ? cleanCode(body.code_acces) : c.code_acces;
    if (code !== c.code_acces) {
      const pris = await DB.prepare("select 1 as x from pc_cohortes where code_acces = ? and id <> ?").bind(code, id).first();
      if (pris) throw new HttpError(409, "Ce code est déjà utilisé. Choisissez-en un autre.");
    }
    await DB.prepare("update pc_cohortes set nom = ?, code_acces = ? where id = ?").bind(nom, code, id).run();
    return json({ id, nom, code_acces: code });
  }

  // Tableau de la cohorte : progression, validations, résultats de chaque client (jamais le journal).
  async function apercuCohorte(id) {
    const c = await cohorteDuCoach(id);
    const { results: insc } = await DB.prepare(
      `select i.id, i.nom_affiche, i.created_at, cl.nom as client_nom, cl.email as client_email
         from pc_inscriptions i join clients cl on cl.id = i.client_id where i.cohorte_id = ? order by i.created_at`
    )
      .bind(id)
      .all();
    const { results: niveaux } = await DB.prepare("select id, numero, titre from pc_niveaux where parcours_id = ? order by numero").bind(c.parcours_id).all();
    const { results: acts } = await DB.prepare(
      `select a.id, a.niveau_id, a.obligatoire, a.questionnaire_id from pc_activites a join pc_niveaux n on n.id = a.niveau_id where n.parcours_id = ?`
    )
      .bind(c.parcours_id)
      .all();
    const { results: prog } = await DB.prepare(
      `select p.inscription_id, p.activite_id from pc_progression p join pc_inscriptions i on i.id = p.inscription_id where i.cohorte_id = ?`
    )
      .bind(id)
      .all();
    const { results: vals } = await DB.prepare(
      `select v.inscription_id, v.niveau_id, v.statut from pc_validations v join pc_inscriptions i on i.id = v.inscription_id where i.cohorte_id = ?`
    )
      .bind(id)
      .all();
    const { results: atts } = await DB.prepare(
      `select a.inscription_id, a.code_verification from pc_attestations a join pc_inscriptions i on i.id = a.inscription_id where i.cohorte_id = ?`
    )
      .bind(id)
      .all();
    const obligatoires = acts.filter((a) => a.obligatoire);
    const qIds = [...new Set(acts.map((a) => a.questionnaire_id).filter(Boolean))];

    const clients = [];
    const profil = {}; // questionnaire_id -> { cle: nombre de clients pour qui ce style est dominant }
    for (const i of insc) {
      const faites = new Set(prog.filter((p) => p.inscription_id === i.id).map((p) => p.activite_id));
      const resultats = await derniersResultats(i.id);
      for (const [qid, r] of Object.entries(resultats)) {
        profil[qid] = profil[qid] || {};
        for (const cle of r.dominants) profil[qid][cle] = (profil[qid][cle] || 0) + 1;
      }
      clients.push({
        inscription_id: i.id,
        nom_affiche: i.nom_affiche,
        client_nom: i.client_nom,
        client_email: i.client_email,
        activites_faites: obligatoires.filter((a) => faites.has(a.id)).length,
        activites_total: obligatoires.length,
        validations: niveaux.map((n) => ({ niveau_id: n.id, numero: n.numero, statut: vals.find((v) => v.inscription_id === i.id && v.niveau_id === n.id)?.statut || null })),
        resultats,
        attestation: atts.find((a) => a.inscription_id === i.id)?.code_verification || null,
      });
    }
    return json({ cohorte: c, niveaux, questionnaires: await questionnairesMeta(qIds), clients, profil_cohorte: profil });
  }

  /* ------------------------------ inscriptions (client) ------------------------------ */

  async function rejoindre() {
    requireAuth(auth);
    if (auth.role !== "client") throw new HttpError(403, "Seul un client peut rejoindre une cohorte.");
    const body = await readBody(request);
    const nom = str(body.nom, "Le nom", { max: 100 });
    const code = String(body.code || "").trim().toUpperCase();
    const client = await DB.prepare("select id, coach_id from clients where id = ?").bind(auth.id).first();
    const coh = await DB.prepare(
      `select c.id, c.coach_id, c.parcours_id, p.statut from pc_cohortes c join pc_parcours p on p.id = c.parcours_id where c.code_acces = ?`
    )
      .bind(code)
      .first();
    if (!coh) throw new HttpError(404, "Code de cohorte inconnu.");
    if (coh.coach_id !== client.coach_id) throw new HttpError(403, "Ce code appartient à un autre consultant.");
    if (coh.statut !== "publie") throw new HttpError(400, "Ce parcours n'est pas disponible.");
    const existante = await DB.prepare("select id from pc_inscriptions where cohorte_id = ? and client_id = ?").bind(coh.id, auth.id).first();
    if (existante) {
      await DB.prepare("update pc_inscriptions set nom_affiche = ? where id = ?").bind(nom, existante.id).run();
      return json({ id: existante.id });
    }
    const id = crypto.randomUUID();
    await DB.prepare("insert into pc_inscriptions (id, cohorte_id, client_id, nom_affiche, created_at) values (?, ?, ?, ?, ?)").bind(id, coh.id, auth.id, nom, nowIso()).run();
    return json({ id }, 201);
  }

  async function mesInscriptions() {
    requireAuth(auth);
    // Un coach peut lister les inscriptions de SES clients (aperçu en lecture seule).
    let clientId = auth.id;
    if (auth.role === "coach") {
      clientId = url.searchParams.get("client_id") || "";
      const own = await DB.prepare("select 1 as x from clients where id = ? and coach_id = ?").bind(clientId, auth.id).first();
      if (!own) throw new HttpError(404, "Client introuvable.");
    }
    const { results } = await DB.prepare(
      `select i.id, i.nom_affiche, c.nom as cohorte_nom, c.parcours_id, p.titre as parcours_titre
         from pc_inscriptions i join pc_cohortes c on c.id = i.cohorte_id join pc_parcours p on p.id = c.parcours_id
        where i.client_id = ? order by i.created_at`
    )
      .bind(clientId)
      .all();
    return json(results);
  }

  async function renommer(id) {
    await inscriptionClient(id);
    const body = await readBody(request);
    const nom = str(body.nom, "Le nom", { max: 100 });
    await DB.prepare("update pc_inscriptions set nom_affiche = ? where id = ?").bind(nom, id).run();
    return json({ ok: true, nom_affiche: nom });
  }

  async function marquerFait(id, activiteId, fait) {
    const ins = await inscriptionClient(id);
    const a = await activiteDuParcours(ins, activiteId);
    if (a.type === "questionnaire" || a.type === "quiz") {
      throw new HttpError(400, "Cette activité se termine en répondant à toutes les questions.");
    }
    const val = await DB.prepare("select statut from pc_validations where inscription_id = ? and niveau_id = ?").bind(id, a.niveau_id).first();
    if (!fait && val && (val.statut === "en_attente" || val.statut === "validee")) {
      throw new HttpError(400, "Ce niveau est déjà soumis ou validé.");
    }
    if (fait) {
      await DB.prepare("insert or ignore into pc_progression (inscription_id, activite_id, fait_le) values (?, ?, ?)").bind(id, activiteId, nowIso()).run();
    } else {
      await DB.prepare("delete from pc_progression where inscription_id = ? and activite_id = ?").bind(id, activiteId).run();
    }
    return json({ ok: true, fait });
  }

  /* ------------------------------ journal (client seul) ------------------------------ */

  async function lireJournal(id) {
    await inscriptionClient(id);
    const { results } = await DB.prepare("select activite_id, contenu, maj_le from pc_journal where inscription_id = ?").bind(id).all();
    return json(results.map((r) => ({ activite_id: r.activite_id, contenu: parse(r.contenu, {}), maj_le: r.maj_le })));
  }

  async function ecrireJournal(id, activiteId) {
    const ins = await inscriptionClient(id);
    const a = await activiteDuParcours(ins, activiteId);
    if (a.type !== "reflexion") throw new HttpError(400, "Cette activité n'a pas de journal.");
    const body = await readBody(request);
    if (body.contenu === null || typeof body.contenu !== "object" || Array.isArray(body.contenu)) throw new HttpError(400, "Contenu invalide.");
    const texte = JSON.stringify(body.contenu);
    if (texte.length > 30000) throw new HttpError(413, "Texte trop long.");
    await DB.prepare(
      `insert into pc_journal (inscription_id, activite_id, contenu, maj_le) values (?, ?, ?, ?)
       on conflict(inscription_id, activite_id) do update set contenu = excluded.contenu, maj_le = excluded.maj_le`
    )
      .bind(id, activiteId, texte, nowIso())
      .run();
    return json({ ok: true });
  }

  /* ------------------------------ questionnaires & quiz ------------------------------ */

  async function correction(question, valeur) {
    return { correcte: valeur === question.bonne_reponse, bonne_reponse: question.bonne_reponse, explication: question.explication };
  }

  async function chargerPassation(p, quiz) {
    const { results: questions } = await DB.prepare("select id, ordre, texte, options, bonne_reponse, explication from pc_questions where questionnaire_id = ? order by ordre")
      .bind(p.questionnaire_id)
      .all();
    const { results: reps } = await DB.prepare("select question_id, valeur from pc_reponses_items where passation_id = ?").bind(p.id).all();
    const reponses = {};
    for (const r of reps) {
      const q = questions.find((x) => x.id === r.question_id);
      reponses[r.question_id] = { valeur: r.valeur, ...(quiz && q ? await correction(q, r.valeur) : {}) };
    }
    return {
      passation: { id: p.id, questionnaire_id: p.questionnaire_id, fin: p.fin },
      // La bonne réponse et l'explication ne sont jamais envoyées avant que le client ait répondu.
      questions: questions.map((q) => ({ id: q.id, ordre: q.ordre, texte: q.texte, options: parse(q.options) })),
      reponses,
    };
  }

  async function demarrerPassation(id) {
    const ins = await inscriptionClient(id);
    const body = await readBody(request);
    const qid = String(body.questionnaire_id || "");
    const act = await DB.prepare(
      `select a.id from pc_activites a join pc_niveaux n on n.id = a.niveau_id where a.questionnaire_id = ? and n.parcours_id = ?`
    )
      .bind(qid, ins.parcours_id)
      .first();
    if (!act) throw new HttpError(404, "Questionnaire introuvable pour ce parcours.");
    const q = await DB.prepare("select id, type, version from pc_questionnaires where id = ?").bind(qid).first();

    let p = await DB.prepare("select id, inscription_id, questionnaire_id, version, debut, fin from pc_passations where inscription_id = ? and questionnaire_id = ? and fin is null order by debut desc").bind(id, qid).first();
    let resultat = null;
    if (!p) {
      const derniere = await DB.prepare("select id, inscription_id, questionnaire_id, version, debut, fin from pc_passations where inscription_id = ? and questionnaire_id = ? order by debut desc").bind(id, qid).first();
      if (derniere && body.refaire !== true) {
        p = derniere;
        const r = (await derniersResultats(id))[qid];
        resultat = r ? { scores: r.scores, dominants: r.dominants } : null;
      } else {
        const pid = crypto.randomUUID();
        await DB.prepare("insert into pc_passations (id, inscription_id, questionnaire_id, version, debut) values (?, ?, ?, ?, ?)").bind(pid, id, qid, q.version, nowIso()).run();
        p = { id: pid, inscription_id: id, questionnaire_id: qid, version: q.version, debut: nowIso(), fin: null };
      }
    }
    return json({ ...(await chargerPassation(p, q.type === "quiz")), resultat });
  }

  async function repondre(passationId) {
    const { p } = await passation(passationId);
    if (p.fin) throw new HttpError(400, "Ce questionnaire est terminé. Recommencez-le pour modifier vos réponses.");
    const body = await readBody(request);
    const question = await DB.prepare("select id, questionnaire_id, options, bonne_reponse, explication from pc_questions where id = ?").bind(String(body.question_id || "")).first();
    if (!question || question.questionnaire_id !== p.questionnaire_id) throw new HttpError(404, "Question introuvable.");
    const q = await DB.prepare("select type, echelle from pc_questionnaires where id = ?").bind(p.questionnaire_id).first();
    const valeur = body.valeur;
    if (!Number.isInteger(valeur)) throw new HttpError(400, "Réponse invalide.");
    if (q.type === "quiz") {
      const options = parse(question.options, []);
      if (valeur < 0 || valeur >= options.length) throw new HttpError(400, "Réponse invalide.");
    } else {
      const valides = (parse(q.echelle, []) || []).map((e) => e.valeur);
      if (!valides.includes(valeur)) throw new HttpError(400, "Réponse invalide.");
    }
    await DB.prepare(
      `insert into pc_reponses_items (passation_id, question_id, valeur, repondu_le) values (?, ?, ?, ?)
       on conflict(passation_id, question_id) do update set valeur = excluded.valeur, repondu_le = excluded.repondu_le`
    )
      .bind(passationId, question.id, valeur, nowIso())
      .run();
    return json({ ok: true, ...(q.type === "quiz" ? await correction(question, valeur) : {}) });
  }

  async function calculer(passationId) {
    const { p, ins } = await passation(passationId);
    const q = await DB.prepare("select id, type, echelle, seuils from pc_questionnaires where id = ?").bind(p.questionnaire_id).first();
    const nbQ = (await DB.prepare("select count(*) as n from pc_questions where questionnaire_id = ?").bind(q.id).first()).n;
    const nbR = (await DB.prepare("select count(*) as n from pc_reponses_items where passation_id = ?").bind(passationId).first()).n;
    if (nbR < nbQ) throw new HttpError(400, `Il reste ${nbQ - nbR} question(s) sans réponse.`);

    let scores = {};
    let dominants = [];
    if (q.type === "quiz") {
      const bonnes = (
        await DB.prepare(
          `select count(*) as n from pc_reponses_items ri join pc_questions qq on qq.id = ri.question_id where ri.passation_id = ? and ri.valeur = qq.bonne_reponse`
        )
          .bind(passationId)
          .first()
      ).n;
      scores = { bonnes, total: nbQ };
    } else {
      const valeurs = (parse(q.echelle, []) || []).map((e) => e.valeur);
      const min = Math.min(...valeurs);
      const max = Math.max(...valeurs);
      const seuils = parse(q.seuils, {});
      const { results } = await DB.prepare(
        `select d.cle, qq.inverse, ri.valeur
           from pc_dimensions d
           join pc_questions qq on qq.dimension_id = d.id
           join pc_reponses_items ri on ri.question_id = qq.id and ri.passation_id = ?
          where d.questionnaire_id = ?`
      )
        .bind(passationId, q.id)
        .all();
      for (const r of results) scores[r.cle] = (scores[r.cle] || 0) + (r.inverse ? min + max - r.valeur : r.valeur);
      if (typeof seuils.dominant_min === "number") {
        dominants = Object.keys(scores).filter((cle) => scores[cle] >= seuils.dominant_min);
      }
    }
    const now = nowIso();
    const { results: acts } = await DB.prepare(
      `select a.id from pc_activites a join pc_niveaux n on n.id = a.niveau_id where a.questionnaire_id = ? and n.parcours_id = ?`
    )
      .bind(q.id, ins.parcours_id)
      .all();
    await DB.batch([
      DB.prepare("update pc_passations set fin = ? where id = ?").bind(now, passationId),
      DB.prepare(
        `insert into pc_resultats (passation_id, inscription_id, questionnaire_id, scores, dominants, calcule_le) values (?, ?, ?, ?, ?, ?)
         on conflict(passation_id) do update set scores = excluded.scores, dominants = excluded.dominants, calcule_le = excluded.calcule_le`
      ).bind(passationId, ins.id, q.id, JSON.stringify(scores), JSON.stringify(dominants), now),
      ...acts.map((a) => DB.prepare("insert or ignore into pc_progression (inscription_id, activite_id, fait_le) values (?, ?, ?)").bind(ins.id, a.id, now)),
    ]);
    return json({ scores, dominants });
  }

  /* ------------------------------ validations ------------------------------ */

  async function soumettre(id, niveauId) {
    const ins = await inscriptionClient(id);
    const niveau = await DB.prepare("select id from pc_niveaux where id = ? and parcours_id = ?").bind(niveauId, ins.parcours_id).first();
    if (!niveau) throw new HttpError(404, "Niveau introuvable.");
    const manquantes = (
      await DB.prepare(
        `select count(*) as n from pc_activites a
          where a.niveau_id = ? and a.obligatoire = 1
            and not exists (select 1 from pc_progression p where p.inscription_id = ? and p.activite_id = a.id)`
      )
        .bind(niveauId, id)
        .first()
    ).n;
    if (manquantes > 0) throw new HttpError(400, `Il reste ${manquantes} activité(s) à terminer.`);
    const v = await DB.prepare("select statut from pc_validations where inscription_id = ? and niveau_id = ?").bind(id, niveauId).first();
    if (v && (v.statut === "en_attente" || v.statut === "validee")) throw new HttpError(400, "Ce niveau est déjà soumis ou validé.");
    await DB.prepare(
      `insert into pc_validations (id, inscription_id, niveau_id, statut, soumise_le) values (?, ?, ?, 'en_attente', ?)
       on conflict(inscription_id, niveau_id) do update set statut = 'en_attente', commentaire = null, soumise_le = excluded.soumise_le, decidee_le = null, decidee_par = null`
    )
      .bind(crypto.randomUUID(), id, niveauId, nowIso())
      .run();
    return json({ ok: true });
  }

  async function listerValidations() {
    requireCoach(auth);
    const statut = url.searchParams.get("statut") || "en_attente";
    if (!["en_attente", "validee", "a_reprendre"].includes(statut)) throw new HttpError(400, "Statut invalide.");
    const { results } = await DB.prepare(
      `select v.id, v.statut, v.commentaire, v.soumise_le, v.decidee_le, v.inscription_id, i.nom_affiche, c.nom as cohorte_nom, n.numero as niveau_numero, n.titre as niveau_titre
         from pc_validations v
         join pc_inscriptions i on i.id = v.inscription_id
         join pc_cohortes c on c.id = i.cohorte_id
         join pc_niveaux n on n.id = v.niveau_id
        where c.coach_id = ? and v.statut = ? order by v.soumise_le`
    )
      .bind(auth.id, statut)
      .all();
    return json(results);
  }

  async function decider(validationId) {
    requireCoach(auth);
    const v = await DB.prepare(
      `select v.id, v.inscription_id, v.statut, c.coach_id, c.parcours_id
         from pc_validations v join pc_inscriptions i on i.id = v.inscription_id join pc_cohortes c on c.id = i.cohorte_id where v.id = ?`
    )
      .bind(validationId)
      .first();
    if (!v || v.coach_id !== auth.id) throw new HttpError(404, "Demande introuvable.");
    if (v.statut !== "en_attente") throw new HttpError(400, "Cette demande a déjà été traitée.");
    const body = await readBody(request);
    const valider = body.valider === true;
    const commentaire = typeof body.commentaire === "string" ? body.commentaire.trim() : "";
    if (!valider && !commentaire) throw new HttpError(400, "Un commentaire est obligatoire pour demander de reprendre un niveau.");
    if (commentaire.length > 2000) throw new HttpError(400, "Commentaire trop long.");
    const now = nowIso();
    await DB.prepare("update pc_validations set statut = ?, commentaire = ?, decidee_le = ?, decidee_par = ? where id = ?")
      .bind(valider ? "validee" : "a_reprendre", commentaire || null, now, auth.id, validationId)
      .run();
    let attestation = null;
    if (valider) {
      const restants = (
        await DB.prepare(
          `select count(*) as n from pc_niveaux n
            where n.parcours_id = ? and not exists (select 1 from pc_validations x where x.inscription_id = ? and x.niveau_id = n.id and x.statut = 'validee')`
        )
          .bind(v.parcours_id, v.inscription_id)
          .first()
      ).n;
      if (restants === 0) {
        const code = crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
        await DB.prepare("insert or ignore into pc_attestations (id, inscription_id, code_verification, delivree_le) values (?, ?, ?, ?)")
          .bind(crypto.randomUUID(), v.inscription_id, code, now)
          .run();
        attestation = true;
      }
    }
    return json({ ok: true, statut: valider ? "validee" : "a_reprendre", attestation_delivree: !!attestation });
  }

  /* ------------------------------ vérification publique ------------------------------ */

  async function verifier(code) {
    // Limite les essais de codes au hasard : 30 codes inconnus par quart d'heure et par adresse.
    const key = `verif:${clientIp(request)}`;
    await throttleCheck(env, key, 30);
    const row = await DB.prepare(
      `select i.nom_affiche as nom, p.titre as parcours, a.delivree_le
         from pc_attestations a
         join pc_inscriptions i on i.id = a.inscription_id
         join pc_cohortes c on c.id = i.cohorte_id
         join pc_parcours p on p.id = c.parcours_id
        where a.code_verification = ?`
    )
      .bind(String(code).trim().toUpperCase())
      .first();
    if (!row) {
      await throttleFail(env, key);
      throw new HttpError(404, "Attestation introuvable.");
    }
    return json(row);
  }

  /* ------------------------------ routeur du module ------------------------------ */

  let m = path.match(/^\/api\/verifier\/([\w-]{4,40})$/);
  if (m && method === "GET") return verifier(m[1]);

  if (!path.startsWith("/api/pc/")) return null;

  if (path === "/api/pc/fiches" && method === "GET") {
    requireAuth(auth);
    return listFiches();
  }
  if (path === "/api/pc/parcours" && method === "GET") {
    requireAuth(auth);
    const { results } = await DB.prepare("select id, titre, description from pc_parcours where statut = 'publie' order by ordre").all();
    return json(results);
  }
  if (path === "/api/pc/cohortes") {
    if (method === "GET") return listCohortes();
    if (method === "POST") return createCohorte();
  }
  m = path.match(/^\/api\/pc\/cohortes\/([\w-]+)$/);
  if (m && method === "PATCH") return patchCohorte(m[1]);
  m = path.match(/^\/api\/pc\/cohortes\/([\w-]+)\/apercu$/);
  if (m && method === "GET") return apercuCohorte(m[1]);

  if (path === "/api/pc/rejoindre" && method === "POST") return rejoindre();
  if (path === "/api/pc/inscriptions/mine" && method === "GET") return mesInscriptions();
  m = path.match(/^\/api\/pc\/inscriptions\/([\w-]+)\/etat$/);
  if (m && method === "GET") return json(await etat(await inscription(m[1])));
  m = path.match(/^\/api\/pc\/inscriptions\/([\w-]+)\/nom$/);
  if (m && method === "POST") return renommer(m[1]);
  m = path.match(/^\/api\/pc\/inscriptions\/([\w-]+)\/activites\/([\w-]+)\/fait$/);
  if (m && method === "POST") return marquerFait(m[1], m[2], true);
  if (m && method === "DELETE") return marquerFait(m[1], m[2], false);
  m = path.match(/^\/api\/pc\/inscriptions\/([\w-]+)\/journal$/);
  if (m && method === "GET") return lireJournal(m[1]);
  m = path.match(/^\/api\/pc\/inscriptions\/([\w-]+)\/journal\/([\w-]+)$/);
  if (m && method === "PUT") return ecrireJournal(m[1], m[2]);
  m = path.match(/^\/api\/pc\/inscriptions\/([\w-]+)\/passations$/);
  if (m && method === "POST") return demarrerPassation(m[1]);
  m = path.match(/^\/api\/pc\/inscriptions\/([\w-]+)\/niveaux\/([\w-]+)\/soumettre$/);
  if (m && method === "POST") return soumettre(m[1], m[2]);

  m = path.match(/^\/api\/pc\/passations\/([\w-]+)\/reponses$/);
  if (m && method === "PUT") return repondre(m[1]);
  m = path.match(/^\/api\/pc\/passations\/([\w-]+)\/calculer$/);
  if (m && method === "POST") return calculer(m[1]);

  if (path === "/api/pc/validations" && method === "GET") return listerValidations();
  m = path.match(/^\/api\/pc\/validations\/([\w-]+)\/decider$/);
  if (m && method === "POST") return decider(m[1]);

  return null;
}
