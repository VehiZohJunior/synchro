// SYNCHRO — catalogue des modules d'accompagnement (transformation).
// Une seule source, lue par le serveur (worker/modules.js) et par les écrans.
// Chaque module = un diagnostic (questions Oui / Parfois / Non), un plan d'action daté
// à partir du lancement, des repères chiffrés et des fiches outils remises au client.
// Contenu validé par le fondateur (2026-12-22) : integration/modules/01-caisse-melangee.md,
// integration/modules/02-tresorerie-aveugle.md, integration/modules/03-prix-mal-calcules.md,
// integration/modules/04-obligations-oubliees.md, integration/modules/05-depenses-mal-choisies.md,
// integration/modules/06-dirigeant-fait-tout.md.

const TOUS = ["entreprise", "solo"];

export const MODULES = [
  {
    key: "caisse-melangee",
    numero: 1,
    famille: "L'argent",
    titre: "La caisse mélangée",
    domaine: "comptabilite",
    duree_semaines: 6,
    probleme:
      "L'argent de l'activité et l'argent personnel ou familial sont dans la même poche. On ne sait pas si l'activité gagne vraiment de l'argent, la caisse se vide sans qu'on sache pourquoi, et on ne peut mesurer aucun progrès ailleurs.",
    buts: [
      "Avoir un compte réservé à l'activité, séparé du vôtre.",
      "Vous verser une rémunération fixe, à date fixe, sans plus puiser dans la caisse.",
      "Noter chaque entrée et chaque sortie le jour même, avec une pièce.",
      "Savoir dire, chaque mois, combien l'activité a réellement gagné.",
    ],
    questions: [
      { key: "q1", texte: "L'activité a-t-elle son propre compte (banque ou Mobile Money), séparé du vôtre ?", bonne: "oui", profils: TOUS },
      { key: "q2", texte: "Payez-vous des dépenses personnelles ou familiales avec l'argent de l'activité ?", bonne: "non", profils: TOUS },
      { key: "q3", texte: "Vous versez-vous une rémunération d'un montant fixe, à une date fixe ?", bonne: "oui", profils: TOUS },
      { key: "q4", texte: "Notez-vous chaque entrée et chaque sortie d'argent le jour même ?", bonne: "oui", profils: TOUS },
      { key: "q5", texte: "Gardez-vous une pièce (reçu, facture, capture Mobile Money) pour chaque sortie ?", bonne: "oui", profils: TOUS },
      { key: "q6", texte: "Le soir, l'argent compté correspond-il à ce qui est noté ?", bonne: "oui", profils: TOUS },
      { key: "q7", texte: "Pouvez-vous dire combien l'activité a gagné le mois dernier, dépenses déduites ?", bonne: "oui", profils: TOUS },
      { key: "q8", texte: "Quand un proche vous demande de l'argent, cela sort-il de la caisse de l'activité ?", bonne: "non", profils: TOUS },
      { key: "q9", texte: "Les personnes qui peuvent sortir de l'argent sont-elles désignées, et chaque sortie est-elle signée ?", bonne: "oui", profils: ["entreprise"] },
    ],
    actions: [
      { key: "a1", semaine: 1, etape: "Voir clair", titre: "Noter pendant 7 jours toutes les entrées et sorties d'argent de l'activité", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a2", semaine: 1, etape: "Voir clair", titre: "Lister les dépenses personnelles payées par l'activité le mois dernier", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a3", semaine: 2, etape: "Séparer", titre: "Ouvrir un compte (banque ou Mobile Money) réservé à l'activité", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a4", semaine: 2, etape: "Séparer", titre: "Donner ce nouveau numéro de paiement aux clients et fournisseurs", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a5", semaine: 2, etape: "Séparer", titre: "Calculer ensemble le montant de votre rémunération", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a6", semaine: 3, etape: "Règles", titre: "Fixer la date de versement de votre rémunération chaque mois", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a7", semaine: 3, etape: "Règles", titre: "Tenir le cahier de caisse chaque jour et garder les pièces dans une boîte à reçus", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a8", semaine: 3, etape: "Règles", titre: "Appliquer la règle « aucune dépense personnelle par la caisse » (urgence = bon de sortie, retenu sur la rémunération)", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a9", semaine: 4, etape: "Entourage", titre: "Prévoir une enveloppe « famille et solidarité » dans votre budget personnel, pas dans la caisse", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a10", semaine: 4, etape: "Entourage", titre: "Désigner qui peut sortir de l'argent et faire signer chaque sortie", responsable: "client", priorite: "moyenne", profils: ["entreprise"] },
      { key: "a11", semaine: 6, etape: "Contrôle", titre: "Faire le premier bilan du mois : recettes − dépenses = ce que l'activité a vraiment gagné", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a12", semaine: 6, etape: "Contrôle", titre: "Refaire le diagnostic et comparer avec le départ", responsable: "consultant", priorite: "moyenne", profils: TOUS },
    ],
    reperes: [
      { key: "r1", nom: "Dépenses personnelles payées par l'activité ce mois-ci", unite: "FCFA", sens: "baisse", cible: 0 },
      { key: "r2", nom: "Jours où la caisse a été notée et comptée", unite: "%", sens: "hausse", cible: 100 },
      { key: "r3", nom: "Écart entre l'argent compté et l'argent noté ce mois-ci", unite: "FCFA", sens: "baisse", cible: 0 },
    ],
    fiches: [
      {
        key: "cahier-caisse",
        titre: "Cahier de caisse",
        consigne: "Une ligne par mouvement d'argent, le jour même. Le soir, comptez l'argent et cochez « vérifié ».",
        colonnes: ["Date", "Libellé", "Entrée", "Sortie", "Solde", "N° de pièce", "Vérifié le soir"],
        lignes: 18,
      },
      {
        key: "bon-sortie",
        titre: "Bon de sortie",
        consigne: "Seulement en cas d'urgence. Le montant est retenu sur votre prochaine rémunération.",
        champs: ["Date", "Montant", "Motif", "Qui sort l'argent", "Retenu sur la rémunération du mois de", "Signature"],
        exemplaires: 3,
      },
      {
        key: "calcul-remuneration",
        titre: "Calcul de la rémunération",
        consigne: "À remplir avec votre consultant.",
        etapes: [
          "Ce que l'activité a gagné (recettes − dépenses) sur les 3 derniers mois connus : mois 1 ……… mois 2 ……… mois 3 ………",
          "Moyenne de ces 3 mois : ……… FCFA",
          "Rémunération prudente choisie, inférieure à cette moyenne : ……… FCFA par mois",
          "Date de versement chaque mois : le ………",
          "Le reste demeure dans l'activité. Le montant est revu après 3 mois de comptes propres.",
          "La forme exacte (salaire ou autre) se confirme avec votre comptable.",
        ],
      },
    ],
    notes_profil: {
      solo: "Le compte de l'activité peut être un deuxième compte à votre nom, réservé uniquement à l'activité.",
      entreprise: "Le compte doit être au nom de l'entreprise. Faites le point avec votre comptable sur les sommes déjà sorties pour des dépenses personnelles.",
    },
  },
  {
    key: "tresorerie-aveugle",
    numero: 2,
    famille: "L'argent",
    titre: "La trésorerie à l'aveugle",
    domaine: "gestion",
    duree_semaines: 6,
    conseil: "À lancer de préférence après le module 1 (caisse séparée) : sinon les chiffres de trésorerie sont faux.",
    probleme:
      "On vend, mais on manque d'argent. L'argent est bloqué chez des clients qui paient en retard, dans du stock qui dort, ou part dans des dépenses qu'on n'avait pas vues venir. On découvre le trou au dernier moment : loyer, fournisseur ou salaires impayés.",
    buts: [
      "Savoir chaque semaine combien d'argent l'activité a, et combien elle aura dans les 4 semaines suivantes.",
      "Avoir la liste de qui vous doit de l'argent, combien et depuis quand, et relancer à date fixe.",
      "Avoir des règles écrites pour vendre à crédit.",
      "Libérer l'argent qui dort dans du stock ou du matériel inutile.",
      "Commencer une réserve pour les coups durs.",
    ],
    questions: [
      { key: "q1", texte: "Savez-vous à tout moment combien d'argent l'activité a, en caisse et sur ses comptes ?", bonne: "oui", profils: TOUS },
      { key: "q2", texte: "Prévoyez-vous, semaine par semaine, l'argent qui va entrer et sortir le mois prochain ?", bonne: "oui", profils: TOUS },
      { key: "q3", texte: "Vous arrive-t-il de ne pas pouvoir payer une dépense prévue (loyer, fournisseur, salaire) faute d'argent ?", bonne: "non", profils: TOUS },
      { key: "q4", texte: "Avez-vous la liste écrite de tous ceux qui vous doivent de l'argent, avec le montant et la date ?", bonne: "oui", profils: TOUS },
      { key: "q5", texte: "Relancez-vous à date fixe les clients en retard de paiement ?", bonne: "oui", profils: TOUS },
      { key: "q6", texte: "Avez-vous des règles écrites pour vendre à crédit (à qui, combien, pour combien de temps) ?", bonne: "oui", profils: TOUS },
      { key: "q7", texte: "Une partie de votre argent dort-elle dans du stock ou du matériel qui ne sert pas ?", bonne: "non", profils: TOUS },
      { key: "q8", texte: "Connaissez-vous les dates auxquelles vous devez payer fournisseurs, impôts et salaires ce mois-ci ?", bonne: "oui", profils: TOUS },
      { key: "q9", texte: "L'activité a-t-elle une réserve d'argent pour faire face à un coup dur ?", bonne: "oui", profils: TOUS },
      { key: "q10", texte: "Quelqu'un d'autre que vous peut-il accorder un crédit à un client sans votre accord ?", bonne: "non", profils: ["entreprise"] },
    ],
    actions: [
      { key: "a1", semaine: 1, etape: "Voir clair", titre: "Compter l'argent disponible aujourd'hui (caisse, comptes, Mobile Money) et le noter", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a2", semaine: 1, etape: "Voir clair", titre: "Dresser la liste de tous ceux qui vous doivent de l'argent : nom, montant, depuis quand", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a3", semaine: 1, etape: "Voir clair", titre: "Lister tout ce que vous devez payer dans les 4 prochaines semaines", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a4", semaine: 2, etape: "Prévoir", titre: "Construire ensemble le plan de trésorerie des 4 prochaines semaines", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a5", semaine: 2, etape: "Prévoir", titre: "Choisir un jour fixe par semaine pour mettre ce plan à jour", responsable: "ensemble", priorite: "moyenne", profils: TOUS },
      { key: "a6", semaine: 3, etape: "Récupérer", titre: "Relancer chaque client en retard, du plus gros montant au plus petit", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a7", semaine: 3, etape: "Récupérer", titre: "Proposer un échéancier écrit aux clients qui ne peuvent pas tout payer d'un coup", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a8", semaine: 4, etape: "Règles", titre: "Écrire vos règles de crédit client : à qui, montant maximum, délai maximum", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a9", semaine: 4, etape: "Règles", titre: "Annoncer à l'équipe qu'aucun crédit n'est accordé sans votre accord", responsable: "client", priorite: "moyenne", profils: ["entreprise"] },
      { key: "a10", semaine: 4, etape: "Règles", titre: "Demander un délai de paiement à vos principaux fournisseurs", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a11", semaine: 5, etape: "Libérer", titre: "Repérer le stock ou le matériel qui ne sert pas, et décider : solder, revendre ou ne plus racheter", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a12", semaine: 6, etape: "Protéger", titre: "Commencer la réserve : mettre de côté chaque semaine un petit montant fixe", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a13", semaine: 6, etape: "Contrôle", titre: "Faire le bilan : comparer le plan de trésorerie avec ce qui s'est vraiment passé", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a14", semaine: 6, etape: "Contrôle", titre: "Refaire le diagnostic et comparer avec le départ", responsable: "consultant", priorite: "moyenne", profils: TOUS },
    ],
    reperes: [
      { key: "r1", nom: "Argent dû par les clients depuis plus de 30 jours", unite: "FCFA", sens: "baisse", cible: 0 },
      { key: "r2", nom: "Semaines où le plan de trésorerie a été mis à jour", unite: "%", sens: "hausse", cible: 100 },
      // cible: null → le montant visé est fixé avec le client quand le suivi commence.
      { key: "r3", nom: "Réserve de l'activité", unite: "FCFA", sens: "hausse", cible: null },
    ],
    fiches: [
      {
        key: "plan-tresorerie",
        titre: "Plan de trésorerie sur 4 semaines",
        consigne: "Remplissez les montants prévus, puis mettez le plan à jour chaque semaine, le même jour. En fin de semaine, notez ce qui s'est réellement passé.",
        grille: {
          colonnes: ["Semaine 1", "Semaine 2", "Semaine 3", "Semaine 4"],
          lignes: [
            { libelle: "Argent disponible en début de semaine", fort: true },
            { libelle: "Entrées prévues", section: true },
            { libelle: "Ventes au comptant" },
            { libelle: "Paiements de clients attendus" },
            { libelle: "Autres entrées" },
            { libelle: "Total des entrées", fort: true },
            { libelle: "Sorties prévues", section: true },
            { libelle: "Fournisseurs" },
            { libelle: "Loyer" },
            { libelle: "Salaires et rémunération" },
            { libelle: "Impôts et cotisations" },
            { libelle: "Autres sorties" },
            { libelle: "Total des sorties", fort: true },
            { libelle: "Argent prévu en fin de semaine (début + entrées − sorties)", fort: true },
            { libelle: "Argent réellement constaté en fin de semaine", fort: true },
          ],
        },
      },
      {
        key: "clients-debiteurs",
        titre: "Liste des clients qui me doivent",
        consigne: "Une ligne par client. Rayez la ligne quand le client a tout payé.",
        colonnes: ["Client", "Téléphone", "Montant dû", "Date de la vente", "Date promise", "Relance 1", "Relance 2", "Payé le"],
        lignes: 16,
      },
      {
        key: "regles-credit",
        titre: "Mes règles de crédit client",
        consigne: "À écrire avec votre consultant, puis à afficher là où vous vendez.",
        etapes: [
          "Je fais crédit seulement à : ………………………………",
          "Montant maximum par client : ……… FCFA",
          "Délai maximum de paiement : ……… jours",
          "Je relance le lendemain de la date promise, puis 15 jours après.",
          "Un client qui n'a pas payé ne reçoit plus de crédit avant d'avoir réglé.",
          "Personne(s) autorisée(s) à accorder un crédit : ………………………………",
        ],
      },
      {
        key: "messages-relance",
        titre: "Messages de relance",
        consigne: "À envoyer par WhatsApp ou SMS. Remplacez les pointillés, restez poli et précis.",
        messages: [
          {
            titre: "1. Le lendemain de la date promise (courtois)",
            texte: "Bonjour ………, j'espère que vous allez bien. Petit rappel : le paiement de ……… FCFA pour ……… était prévu hier. Pouvez-vous me dire quand vous pourrez le régler ? Merci beaucoup.",
          },
          {
            titre: "2. Quinze jours après (ferme)",
            texte: "Bonjour ………, le montant de ……… FCFA est toujours en attente depuis le ………. J'ai besoin d'une date précise de paiement. Merci de me la donner aujourd'hui.",
          },
          {
            titre: "3. Pour un client en difficulté (échéancier)",
            texte: "Bonjour ………, je comprends que la période est difficile. Je vous propose de régler les ……… FCFA en ……… fois : ……… FCFA le ………, ……… FCFA le ………. Êtes-vous d'accord ? Je vous envoie ce plan par écrit.",
          },
        ],
      },
    ],
    notes_profil: {
      solo: "Si votre activité n'a pas de stock, l'action de la semaine 5 porte sur le matériel ou les achats qui ne servent pas.",
      entreprise: "Le plan de trésorerie peut être tenu par la personne chargée des finances, mais c'est vous qui le relisez chaque semaine.",
    },
  },
  {
    key: "prix-mal-calcules",
    numero: 3,
    famille: "L'argent",
    titre: "Les prix mal calculés",
    domaine: "gestion",
    duree_semaines: 6,
    conseil: "Plus facile après le module 1 : la rémunération du dirigeant y est fixée, et elle fait partie des coûts.",
    probleme:
      "On fixe ses prix en copiant le voisin ou « au feeling ». On oublie une partie des coûts : son propre temps, le transport, l'emballage, les pertes, les frais Mobile Money, le loyer. Résultat : on vend beaucoup mais il ne reste presque rien, certains produits font perdre de l'argent sans qu'on le sache, et les remises sont accordées sans compter.",
    buts: [
      "Connaître le coût de revient complet de vos principaux produits ou services.",
      "Savoir lesquels rapportent et lesquels font perdre de l'argent.",
      "Connaître le chiffre d'affaires minimum à faire chaque mois pour ne pas perdre d'argent.",
      "Avoir une méthode écrite pour fixer et revoir vos prix, et des règles pour les remises.",
    ],
    questions: [
      { key: "q1", texte: "Connaissez-vous le coût de revient exact de vos principaux produits ou services ?", bonne: "oui", profils: TOUS },
      { key: "q2", texte: "Dans ce coût, comptez-vous votre propre temps de travail ?", bonne: "oui", profils: TOUS },
      { key: "q3", texte: "Comptez-vous les frais cachés : transport, emballage, pertes, casse, frais Mobile Money ?", bonne: "oui", profils: TOUS },
      { key: "q4", texte: "Vos prix couvrent-ils aussi vos charges fixes du mois (loyer, électricité, salaires) ?", bonne: "oui", profils: TOUS },
      { key: "q5", texte: "Savez-vous quels produits ou services vous rapportent le plus, et lesquels vous font perdre de l'argent ?", bonne: "oui", profils: TOUS },
      { key: "q6", texte: "Fixez-vous vos prix surtout en copiant ceux des concurrents ?", bonne: "non", profils: TOUS },
      { key: "q7", texte: "Connaissez-vous le chiffre d'affaires minimum à faire chaque mois pour ne pas perdre d'argent ?", bonne: "oui", profils: TOUS },
      { key: "q8", texte: "Accordez-vous des remises sans savoir ce qu'elles vous coûtent ?", bonne: "non", profils: TOUS },
      { key: "q9", texte: "Avez-vous revu vos prix depuis la dernière hausse de vos coûts (fournisseurs, transport, loyer) ?", bonne: "oui", profils: TOUS },
      { key: "q10", texte: "Vos vendeurs peuvent-ils baisser les prix sans votre accord ?", bonne: "non", profils: ["entreprise"] },
    ],
    actions: [
      { key: "a1", semaine: 1, etape: "Voir clair", titre: "Lister vos 5 produits ou services les plus vendus", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a2", semaine: 1, etape: "Voir clair", titre: "Noter, pour chacun, son prix de vente actuel et la façon dont il a été fixé", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a3", semaine: 2, etape: "Compter", titre: "Calculer ensemble le coût direct de chaque produit : achats, matières, transport, emballage, pertes, frais de paiement", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a4", semaine: 2, etape: "Compter", titre: "Faire la liste de vos charges fixes du mois : loyer, électricité, téléphone, salaires, votre rémunération", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a5", semaine: 2, etape: "Compter", titre: "Estimer le temps passé sur chaque produit ou service", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a6", semaine: 3, etape: "Comprendre", titre: "Calculer ensemble la marge de chaque produit et repérer ceux qui font perdre de l'argent", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a7", semaine: 3, etape: "Comprendre", titre: "Calculer ensemble votre chiffre d'affaires minimum du mois (seuil de rentabilité)", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a8", semaine: 4, etape: "Décider", titre: "Comparer vos prix avec ceux du marché et avec ce que vos clients sont prêts à payer", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a9", semaine: 4, etape: "Décider", titre: "Décider pour chaque produit : garder le prix, l'augmenter, réduire son coût ou arrêter de le vendre", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a10", semaine: 5, etape: "Appliquer", titre: "Annoncer les nouveaux prix à vos clients, avec une explication simple", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a11", semaine: 5, etape: "Appliquer", titre: "Écrire vos règles de remise : à qui, combien au maximum, à quelle condition", responsable: "ensemble", priorite: "moyenne", profils: TOUS },
      { key: "a12", semaine: 5, etape: "Appliquer", titre: "Informer l'équipe des nouveaux prix et des règles de remise", responsable: "client", priorite: "moyenne", profils: ["entreprise"] },
      { key: "a13", semaine: 6, etape: "Contrôle", titre: "Comparer la marge du mois avec celle du départ", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a14", semaine: 6, etape: "Contrôle", titre: "Refaire le diagnostic et comparer avec le départ", responsable: "consultant", priorite: "moyenne", profils: TOUS },
    ],
    reperes: [
      { key: "r1", nom: "Marge moyenne sur vos produits principaux", unite: "%", sens: "hausse", cible: null },
      { key: "r2", nom: "Produits ou services vendus à perte", unite: "", sens: "baisse", cible: 0 },
      { key: "r3", nom: "Chiffre d'affaires du mois, comparé au minimum nécessaire", unite: "%", sens: "hausse", cible: 100 },
    ],
    fiches: [
      {
        key: "cout-revient",
        titre: "Calcul du coût de revient",
        consigne: "Une colonne par produit ou service. Valeur d'une heure = rémunération mensuelle visée ÷ heures travaillées dans le mois.",
        grille: {
          colonnes: ["Produit 1", "Produit 2", "Produit 3"],
          lignes: [
            { libelle: "Coûts directs", section: true },
            { libelle: "Achats ou matières" },
            { libelle: "Transport" },
            { libelle: "Emballage" },
            { libelle: "Pertes et casse" },
            { libelle: "Frais de paiement (Mobile Money)" },
            { libelle: "Temps de travail (heures × valeur d'une heure)" },
            { libelle: "Coût direct", fort: true },
            { libelle: "Part des charges fixes" },
            { libelle: "Coût de revient complet", fort: true },
            { libelle: "Résultat", section: true },
            { libelle: "Prix de vente actuel" },
            { libelle: "Marge (prix − coût complet)", fort: true },
            { libelle: "Marge en % du prix", fort: true },
          ],
        },
      },
      {
        key: "charges-seuil",
        titre: "Mes charges fixes et mon chiffre d'affaires minimum",
        consigne: "Les charges fixes sont celles que vous payez même si vous ne vendez rien.",
        grille: {
          colonnes: ["Montant du mois"],
          lignes: [
            { libelle: "Loyer" },
            { libelle: "Électricité et eau" },
            { libelle: "Téléphone et internet" },
            { libelle: "Salaires" },
            { libelle: "Ma rémunération" },
            { libelle: "Autres charges fixes" },
            { libelle: "Total des charges fixes", fort: true },
          ],
        },
        etapes: [
          "Sur 100 FCFA vendus, il me reste en moyenne ……… FCFA après les coûts directs.",
          "Chiffre d'affaires minimum du mois = total des charges fixes ÷ (ce reste ÷ 100) = ……… FCFA.",
          "En dessous de ce montant, le mois fait perdre de l'argent ; au-dessus, il en fait gagner.",
        ],
      },
      {
        key: "decision-produits",
        titre: "Décision produit par produit",
        consigne: "Décision : garder le prix, l'augmenter, réduire le coût, ou arrêter de vendre le produit.",
        colonnes: ["Produit", "Prix actuel", "Coût complet", "Marge", "Décision", "Nouveau prix", "Date d'application"],
        lignes: 10,
      },
      {
        key: "regles-remise",
        titre: "Mes règles de remise",
        consigne: "À écrire avec votre consultant.",
        etapes: [
          "J'accorde une remise seulement à : ………………………………",
          "Remise maximum : ……… %",
          "À condition de : ……… (quantité, paiement comptant, client fidèle)",
          "Personne(s) autorisée(s) à accorder une remise : ………………………………",
          "Jamais de remise qui fait vendre en dessous du coût de revient complet.",
        ],
      },
      {
        key: "annonce-prix",
        titre: "Message d'annonce des nouveaux prix",
        consigne: "À envoyer par WhatsApp ou SMS quelques jours avant la date d'application.",
        messages: [
          {
            titre: "Annonce des nouveaux prix",
            texte: "Bonjour ………, merci pour votre confiance. À partir du ………, le prix de ……… passera à ……… FCFA, en raison de ……… (hausse de nos coûts / amélioration de la qualité). Nous restons à votre service et à votre écoute.",
          },
        ],
      },
    ],
    notes_profil: {
      solo: "Pour un service, votre temps de travail est souvent le premier coût : il doit toujours être compté.",
      entreprise: "Le calcul peut être préparé par le comptable ou la personne chargée des finances, mais les décisions de prix restent les vôtres.",
    },
  },
  {
    key: "obligations-oubliees",
    numero: 4,
    famille: "L'argent",
    titre: "Les obligations oubliées",
    domaine: "gestion",
    duree_semaines: 6,
    conseil: "Plus facile après le module 2 : le plan de trésorerie et la réserve aident à payer les échéances à temps. Le module ne donne ni taux ni date légale : tout est vérifié avec un comptable ou l'organisme concerné.",
    probleme:
      "Impôts, cotisations sociales, déclarations, loyer, assurances, licences, renouvellements de documents : chacune de ces obligations a sa date, et on les découvre souvent trop tard, quand on vous les réclame. Résultat : pénalités, intérêts de retard, fermeture administrative possible, et de grosses sommes à trouver d'un coup parce que rien n'avait été mis de côté.",
    buts: [
      "Avoir la liste complète de vos obligations, vérifiée par un professionnel.",
      "Avoir un calendrier sur 12 mois, avec un rappel avant chaque échéance.",
      "Mettre de côté chaque mois l'argent des obligations à venir.",
      "Régulariser ou planifier vos retards, et ranger toutes vos preuves au même endroit.",
    ],
    questions: [
      { key: "q1", texte: "Avez-vous une liste écrite de toutes les obligations de votre activité (impôts, cotisations, déclarations, loyer, assurances, renouvellements) ?", bonne: "oui", profils: TOUS },
      { key: "q2", texte: "Connaissez-vous la date limite de chacune ?", bonne: "oui", profils: TOUS },
      { key: "q3", texte: "Avez-vous payé une pénalité ou des intérêts de retard au cours des 12 derniers mois ?", bonne: "non", profils: TOUS },
      { key: "q4", texte: "Mettez-vous de l'argent de côté chaque mois pour les impôts et cotisations à venir ?", bonne: "oui", profils: TOUS },
      { key: "q5", texte: "Recevez-vous un rappel avant chaque échéance ?", bonne: "oui", profils: TOUS },
      { key: "q6", texte: "Vos documents officiels (registre, autorisations, contrats, attestations) sont-ils à jour et rangés au même endroit ?", bonne: "oui", profils: TOUS },
      { key: "q7", texte: "Gardez-vous la preuve de chaque paiement et de chaque déclaration ?", bonne: "oui", profils: TOUS },
      { key: "q8", texte: "Découvrez-vous parfois une obligation seulement quand on vous la réclame ?", bonne: "non", profils: TOUS },
      { key: "q9", texte: "Faites-vous vérifier vos obligations par un comptable ou un conseiller au moins une fois par an ?", bonne: "oui", profils: TOUS },
      { key: "q10", texte: "Une seule personne connaît-elle toutes les échéances, sans que personne ne puisse la remplacer ?", bonne: "non", profils: ["entreprise"] },
    ],
    actions: [
      { key: "a1", semaine: 1, etape: "Recenser", titre: "Rassembler tous les papiers reçus en 12 mois de l'administration, du bailleur, de l'assureur et des organismes", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a2", semaine: 1, etape: "Recenser", titre: "Lister ensemble toutes les obligations : impôts, cotisations, déclarations, loyer, assurances, licences, renouvellements", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a3", semaine: 2, etape: "Vérifier", titre: "Faire vérifier cette liste par un comptable ou l'organisme concerné, et noter ce qui manque", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a4", semaine: 2, etape: "Vérifier", titre: "Repérer les retards, les sommes dues et les pénalités en cours", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a5", semaine: 3, etape: "Planifier", titre: "Construire le calendrier des obligations sur 12 mois", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a6", semaine: 3, etape: "Planifier", titre: "Programmer un rappel 7 jours avant chaque échéance (téléphone ou agenda)", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a7", semaine: 4, etape: "Provisionner", titre: "Calculer ensemble le montant à mettre de côté chaque mois pour les obligations", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a8", semaine: 4, etape: "Provisionner", titre: "Mettre ce montant de côté chaque mois, à date fixe, à part de l'argent courant", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a9", semaine: 5, etape: "Régulariser", titre: "Contacter les organismes pour chaque retard et demander un échéancier écrit", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a10", semaine: 5, etape: "Régulariser", titre: "Ranger documents officiels et preuves de paiement dans un classeur unique", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a11", semaine: 5, etape: "Régulariser", titre: "Désigner un responsable des échéances et son remplaçant", responsable: "client", priorite: "moyenne", profils: ["entreprise"] },
      { key: "a12", semaine: 6, etape: "Contrôle", titre: "Vérifier ensemble qu'aucune échéance du mois n'a été manquée", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a13", semaine: 6, etape: "Contrôle", titre: "Fixer la date d'un point annuel avec un comptable ou un conseiller", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a14", semaine: 6, etape: "Contrôle", titre: "Refaire le diagnostic et comparer avec le départ", responsable: "consultant", priorite: "moyenne", profils: TOUS },
    ],
    reperes: [
      { key: "r1", nom: "Échéances manquées ou payées en retard ce mois-ci", unite: "", sens: "baisse", cible: 0 },
      { key: "r2", nom: "Pénalités et intérêts de retard payés ce mois-ci", unite: "FCFA", sens: "baisse", cible: 0 },
      { key: "r3", nom: "Argent mis de côté ce mois-ci pour les obligations, comparé au montant prévu", unite: "%", sens: "hausse", cible: 100 },
    ],
    fiches: [
      {
        key: "calendrier-obligations",
        titre: "Calendrier de mes obligations",
        consigne: "Une ligne par obligation. Dates et montants à vérifier avec votre comptable ou l'organisme concerné.",
        colonnes: ["Obligation", "Organisme", "Fréquence", "Date limite", "Montant estimé", "Qui s'en occupe", "Preuve gardée"],
        lignes: 14,
      },
      {
        key: "mise-de-cote",
        titre: "Ce que je mets de côté chaque mois",
        consigne: "Pour chaque obligation, divisez le montant estimé sur l'année par 12.",
        colonnes: ["Obligation", "Montant estimé sur l'année", "À mettre de côté chaque mois (÷ 12)"],
        lignes: 10,
        etapes: [
          "Total à mettre de côté chaque mois : ……… FCFA",
          "Jour fixe du mois pour le mettre de côté : ………",
          "Où je le mets de côté (compte, caisse séparée) : ………",
        ],
      },
      {
        key: "classeur-documents",
        titre: "Mon classeur des documents",
        consigne: "Cochez ce qui est rangé dans le classeur. Un seul classeur, toujours au même endroit.",
        cases: [
          "Registre de commerce et documents d'identification de l'activité",
          "Autorisations et licences",
          "Contrat de bail",
          "Contrats d'assurance",
          "Déclarations envoyées",
          "Preuves de paiement",
          "Courriers reçus des organismes",
          "Échéanciers accordés",
        ],
      },
      {
        key: "en-cas-de-retard",
        titre: "En cas de retard",
        consigne: "Agir avant la date vaut toujours mieux qu'attendre la relance.",
        etapes: [
          "Ne pas attendre la relance de l'organisme.",
          "Le contacter avant la date limite.",
          "Expliquer la situation et proposer un échéancier réaliste.",
          "Obtenir l'accord par écrit.",
          "Respecter chaque date de l'échéancier.",
          "Garder toutes les preuves dans le classeur.",
        ],
      },
    ],
    notes_profil: {
      solo: "Listez séparément vos obligations personnelles et celles de l'activité (voir le module 1).",
      entreprise: "Le suivi peut être confié à une personne, mais vous relisez le calendrier chaque mois, et un remplaçant connaît les échéances.",
    },
  },
  {
    key: "depenses-mal-choisies",
    numero: 5,
    famille: "L'argent",
    titre: "Les dépenses mal choisies",
    domaine: "gestion",
    duree_semaines: 6,
    conseil: "Plus facile après le module 1 : les dépenses de l'activité doivent déjà être séparées des dépenses personnelles.",
    probleme:
      "On achète sans priorité : du matériel qui ne sert presque pas, du stock qui dort, des abonnements oubliés, un local ou un véhicule trop chers pour ce que l'activité gagne, des dépenses d'image faites trop tôt. On emprunte parfois pour une dépense qui ne rapporte rien. Chaque dépense paraît petite ou justifiée, mais ensemble elles mangent l'argent qui manquera ensuite pour l'essentiel.",
    buts: [
      "Savoir où part votre argent, poste par poste.",
      "Supprimer ou réduire les dépenses qui ne servent pas l'activité.",
      "Avoir une règle d'achat écrite et un budget mensuel.",
      "Ne plus décider un investissement ou un emprunt sans savoir ce qu'il rapporte.",
    ],
    questions: [
      { key: "q1", texte: "Avant une grosse dépense, vous demandez-vous ce qu'elle va rapporter ou faire économiser ?", bonne: "oui", profils: TOUS },
      { key: "q2", texte: "Avez-vous la liste écrite de toutes vos dépenses régulières (loyer, téléphone, transport, abonnements) ?", bonne: "oui", profils: TOUS },
      { key: "q3", texte: "Payez-vous des abonnements ou des services que vous n'utilisez presque plus ?", bonne: "non", profils: TOUS },
      { key: "q4", texte: "Avez-vous acheté ces 12 derniers mois du matériel ou du stock qui sert peu ou pas ?", bonne: "non", profils: TOUS },
      { key: "q5", texte: "Comparez-vous au moins deux devis ou deux fournisseurs avant un achat important ?", bonne: "oui", profils: TOUS },
      { key: "q6", texte: "Avez-vous déjà emprunté pour une dépense qui ne rapporte rien à l'activité ?", bonne: "non", profils: TOUS },
      { key: "q7", texte: "Vos dépenses d'image (local, véhicule, décoration, réceptions) sont-elles en rapport avec ce que l'activité gagne ?", bonne: "oui", profils: TOUS },
      { key: "q8", texte: "Avez-vous fixé un montant au-delà duquel une dépense attend 48 heures avant d'être décidée ?", bonne: "oui", profils: TOUS },
      { key: "q9", texte: "Faites-vous le point sur vos dépenses au moins une fois par mois ?", bonne: "oui", profils: TOUS },
      { key: "q10", texte: "Des employés peuvent-ils engager des dépenses sans accord ni limite écrite ?", bonne: "non", profils: ["entreprise"] },
    ],
    actions: [
      { key: "a1", semaine: 1, etape: "Voir clair", titre: "Relever toutes les dépenses de l'activité des 3 derniers mois", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a2", semaine: 1, etape: "Voir clair", titre: "Classer ensemble chaque dépense : indispensable, utile ou évitable", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a3", semaine: 2, etape: "Trier", titre: "Lister les abonnements, services et contrats en cours, et repérer ceux qui ne servent plus", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a4", semaine: 2, etape: "Trier", titre: "Repérer le matériel et le stock qui dorment, et décider : utiliser, vendre ou louer", responsable: "ensemble", priorite: "moyenne", profils: TOUS },
      { key: "a5", semaine: 3, etape: "Couper", titre: "Résilier ou réduire les dépenses classées évitables", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a6", semaine: 3, etape: "Couper", titre: "Comparer ou renégocier les 3 plus grosses dépenses régulières", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a7", semaine: 4, etape: "Règles", titre: "Écrire ensemble la règle d'achat : seuil, délai de 48 heures, deux devis, ce que la dépense rapporte", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a8", semaine: 4, etape: "Règles", titre: "Fixer ensemble un budget mensuel par grand poste de dépenses", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a9", semaine: 4, etape: "Règles", titre: "Fixer par écrit qui peut engager une dépense, et jusqu'à quel montant", responsable: "client", priorite: "moyenne", profils: ["entreprise"] },
      { key: "a10", semaine: 5, etape: "Investir mieux", titre: "Lister les investissements prévus et calculer pour chacun ce qu'il rapporte et en combien de mois il se rembourse", responsable: "ensemble", priorite: "moyenne", profils: TOUS },
      { key: "a11", semaine: 5, etape: "Investir mieux", titre: "Revoir les dettes en cours et prévoir de rembourser d'abord les plus chères", responsable: "ensemble", priorite: "moyenne", profils: TOUS },
      { key: "a12", semaine: 6, etape: "Contrôle", titre: "Comparer les dépenses du mois avec le budget", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a13", semaine: 6, etape: "Contrôle", titre: "Calculer ce que les coupes font économiser chaque mois", responsable: "ensemble", priorite: "moyenne", profils: TOUS },
      { key: "a14", semaine: 6, etape: "Contrôle", titre: "Refaire le diagnostic et comparer avec le départ", responsable: "consultant", priorite: "moyenne", profils: TOUS },
    ],
    reperes: [
      { key: "r1", nom: "Dépenses évitables payées ce mois-ci", unite: "FCFA", sens: "baisse", cible: 0 },
      { key: "r2", nom: "Économies obtenues chaque mois grâce au module", unite: "FCFA", sens: "hausse", cible: null },
      { key: "r3", nom: "Dépenses du mois, comparées au budget fixé", unite: "%", sens: "baisse", cible: 100 },
    ],
    fiches: [
      {
        key: "tri-depenses",
        titre: "Tri de mes dépenses",
        consigne: "Une ligne par dépense. Cochez une seule case par ligne, puis décidez : garder, réduire ou arrêter.",
        colonnes: ["Dépense", "Montant par mois", "Indispensable", "Utile", "Évitable", "Décision"],
        lignes: 16,
      },
      {
        key: "regle-achat",
        titre: "Ma règle d'achat",
        consigne: "À écrire avec votre consultant, puis à afficher là où vous décidez vos achats.",
        etapes: [
          "Au-delà de ……… FCFA, j'attends 48 heures avant de décider.",
          "Je demande au moins deux devis.",
          "Je réponds par écrit : que va rapporter ou faire économiser cette dépense, et en combien de mois ?",
          "Si je dois emprunter, la dépense doit rapporter plus que ce que coûte le crédit.",
          "Pas de dépense d'image tant que l'essentiel n'est pas payé.",
        ],
      },
      {
        key: "budget-mois",
        titre: "Mon budget du mois",
        consigne: "Remplissez le budget en début de mois, le réel en fin de mois. Écart = réel − budget.",
        grille: {
          colonnes: ["Budget", "Réel", "Écart"],
          lignes: [
            { libelle: "Achats et stock" },
            { libelle: "Local et charges" },
            { libelle: "Transport" },
            { libelle: "Téléphone et internet" },
            { libelle: "Salaires et rémunération" },
            { libelle: "Abonnements et services" },
            { libelle: "Entretien et réparations" },
            { libelle: "Publicité" },
            { libelle: "Remboursements de dettes" },
            { libelle: "Autres" },
            { libelle: "Total", fort: true },
          ],
        },
      },
      {
        key: "avant-investir",
        titre: "Avant d'investir",
        consigne: "Nombre de mois pour se rembourser = coût total ÷ ce que l'investissement rapporte ou fait économiser chaque mois.",
        grille: {
          colonnes: ["Investissement 1", "Investissement 2"],
          lignes: [
            { libelle: "Ce que c'est" },
            { libelle: "Coût total" },
            { libelle: "Ce qu'il rapporte ou fait économiser chaque mois" },
            { libelle: "Nombre de mois pour se rembourser", fort: true },
            { libelle: "Coût du crédit, s'il faut emprunter" },
            { libelle: "Ce qui se passe si ça ne marche pas" },
            { libelle: "Décision", fort: true },
          ],
        },
      },
    ],
    notes_profil: {
      solo: "Vos dépenses personnelles restent hors du tri : elles relèvent de la rémunération fixée au module 1.",
      entreprise: "Chaque responsable peut recevoir son budget de poste, mais les dépenses au-delà du seuil restent validées par vous.",
    },
  },
  {
    key: "dirigeant-fait-tout",
    numero: 6,
    famille: "Le dirigeant",
    titre: "Le dirigeant qui fait tout",
    domaine: "leadership",
    duree_semaines: 6,
    conseil: "On confie d'abord des tâches simples, puis des tâches plus importantes. Déléguer n'est pas abandonner : on confie un résultat, on fixe des limites, on fait le point à date fixe.",
    probleme:
      "Le dirigeant fait tout lui-même : vendre, produire, encaisser, acheter, répondre au téléphone, régler chaque petit problème. Tout passe par lui, tout attend son accord. Il est interrompu sans cesse, n'a plus de temps pour réfléchir à l'avenir, s'épuise, et l'activité ne peut pas grandir au-delà de ses propres heures. S'il tombe malade, tout s'arrête.",
    buts: [
      "Savoir où part votre temps, tâche par tâche.",
      "Confier ou supprimer au moins 6 tâches qui ne demandaient pas votre savoir-faire.",
      "Avoir 2 heures protégées chaque semaine pour piloter l'activité, et un jour de repos.",
      "Pouvoir vous absenter quelques jours sans que l'activité s'arrête.",
    ],
    questions: [
      { key: "q1", texte: "Savez-vous combien d'heures vous travaillez chaque semaine ?", bonne: "oui", profils: TOUS },
      { key: "q2", texte: "Pouvez-vous vous absenter une semaine sans que l'activité s'arrête ?", bonne: "oui", profils: TOUS },
      { key: "q3", texte: "Faites-vous vous-même des tâches qu'une autre personne ou un outil pourrait faire ?", bonne: "non", profils: TOUS },
      { key: "q4", texte: "Êtes-vous interrompu plusieurs fois par heure pour des questions ou des décisions ?", bonne: "non", profils: TOUS },
      { key: "q5", texte: "Avez-vous chaque semaine un moment réservé pour réfléchir à l'avenir de l'activité ?", bonne: "oui", profils: TOUS },
      { key: "q6", texte: "Les façons de faire importantes sont-elles écrites, et pas seulement dans votre tête ?", bonne: "oui", profils: TOUS },
      { key: "q7", texte: "Reprenez-vous le travail confié à d'autres parce que « c'est plus rapide de le faire soi-même » ?", bonne: "non", profils: TOUS },
      { key: "q8", texte: "Prenez-vous au moins un jour de repos complet par semaine ?", bonne: "oui", profils: TOUS },
      { key: "q9", texte: "Savez-vous dire non aux demandes qui ne servent pas l'activité ?", bonne: "oui", profils: TOUS },
      { key: "q10", texte: "Vos employés attendent-ils votre accord pour presque toutes les décisions, même petites ?", bonne: "non", profils: ["entreprise"] },
      { key: "q11", texte: "Faites-vous appel à une aide extérieure (prestataire, apprenti, outil) pour les tâches qui ne demandent pas votre savoir-faire ?", bonne: "oui", profils: ["solo"] },
    ],
    actions: [
      { key: "a1", semaine: 1, etape: "Voir clair", titre: "Noter pendant 7 jours tout ce que vous faites, heure par heure", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a2", semaine: 1, etape: "Voir clair", titre: "Classer ensemble chaque tâche : seulement moi, un autre pourrait, à supprimer", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a3", semaine: 2, etape: "Choisir", titre: "Choisir ensemble les 3 premières tâches à confier ou à supprimer", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a4", semaine: 2, etape: "Choisir", titre: "Choisir pour chacune la personne qui la reprendra", responsable: "client", priorite: "haute", profils: ["entreprise"] },
      { key: "a4s", semaine: 2, etape: "Choisir", titre: "Choisir pour chacune comment la confier : prestataire, apprenti, proche formé ou outil", responsable: "client", priorite: "haute", profils: ["solo"] },
      { key: "a5", semaine: 3, etape: "Transmettre", titre: "Écrire ensemble la fiche de passation de chaque tâche", responsable: "ensemble", priorite: "haute", profils: TOUS },
      { key: "a6", semaine: 3, etape: "Transmettre", titre: "Montrer la tâche une fois, puis la faire faire devant vous", responsable: "client", priorite: "haute", profils: ["entreprise"] },
      { key: "a6s", semaine: 3, etape: "Transmettre", titre: "Mettre en place l'aide choisie pour la première tâche", responsable: "client", priorite: "haute", profils: ["solo"] },
      { key: "a7", semaine: 4, etape: "Lâcher prise", titre: "Fixer par écrit les décisions que chacun prend seul, et jusqu'à quel montant", responsable: "ensemble", priorite: "haute", profils: ["entreprise"] },
      { key: "a8", semaine: 4, etape: "Lâcher prise", titre: "Bloquer chaque semaine 2 heures sans interruption pour piloter l'activité", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a9", semaine: 5, etape: "Protéger son temps", titre: "Fixer des moments pour répondre aux messages et questions, au lieu d'être interrompu toute la journée", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a10", semaine: 5, etape: "Protéger son temps", titre: "Prendre un jour de repos complet par semaine, et le tenir", responsable: "client", priorite: "moyenne", profils: TOUS },
      { key: "a11", semaine: 5, etape: "Protéger son temps", titre: "Confier ou supprimer 3 nouvelles tâches", responsable: "ensemble", priorite: "moyenne", profils: TOUS },
      { key: "a12", semaine: 6, etape: "Contrôle", titre: "Refaire le relevé de 7 jours et comparer avec le départ", responsable: "client", priorite: "haute", profils: TOUS },
      { key: "a13", semaine: 6, etape: "Contrôle", titre: "Faire le point : ce qui est bien repris, ce qui doit être corrigé", responsable: "ensemble", priorite: "moyenne", profils: TOUS },
      { key: "a14", semaine: 6, etape: "Contrôle", titre: "Refaire le diagnostic et comparer avec le départ", responsable: "consultant", priorite: "moyenne", profils: TOUS },
    ],
    reperes: [
      { key: "r1", nom: "Heures travaillées par semaine", unite: "heures", sens: "baisse", cible: null },
      { key: "r2", nom: "Tâches confiées ou supprimées depuis le début du module", unite: "", sens: "hausse", cible: 6 },
      { key: "r3", nom: "Heures par semaine consacrées à piloter l'activité", unite: "heures", sens: "hausse", cible: 2 },
    ],
    fiches: [
      {
        key: "releve-temps",
        titre: "Relevé de mon temps sur 7 jours",
        consigne: "Notez tout, même les petites tâches. Pour chaque ligne, cochez une seule case.",
        colonnes: ["Jour", "De … à …", "Ce que je fais", "Seulement moi", "Un autre pourrait", "À supprimer"],
        lignes: 18,
      },
      {
        key: "passation",
        titre: "Fiche de passation d'une tâche",
        consigne: "On confie un résultat, avec des limites claires, et une date pour faire le point.",
        champs: [
          "Tâche",
          "Confiée à",
          "Résultat attendu",
          "Étapes",
          "Ce que la personne décide seule",
          "Ce qu'elle doit me demander",
          "En cas de doute, appeler",
          "Date de démarrage",
          "Date du premier point",
        ],
        exemplaires: 2,
      },
      {
        key: "qui-decide",
        titre: "Qui décide quoi",
        consigne: "Une ligne par personne ou prestataire. Ce qui n'est pas écrit ici vous est soumis.",
        colonnes: ["Personne ou prestataire", "Décisions prises seule", "Montant maximum", "Ce qu'elle me soumet"],
        lignes: 8,
      },
      {
        key: "semaine-protegee",
        titre: "Ma semaine protégée",
        consigne: "Notez l'heure de chaque moment, puis tenez-vous-y comme à un rendez-vous client.",
        grille: {
          colonnes: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"],
          lignes: [
            { libelle: "Pilotage de l'activité (2 h)" },
            { libelle: "Réponses aux messages et questions" },
            { libelle: "Travail sans interruption" },
            { libelle: "Repos", fort: true },
          ],
        },
      },
    ],
    notes_profil: {
      solo: "Sans équipe, déléguer veut dire confier à un prestataire, un apprenti, un proche formé, ou laisser un outil faire. Le but reste le même : garder pour vous ce que vous seul savez faire.",
      entreprise: "On confie un résultat avec des limites claires, pas seulement une liste de gestes. Acceptez que ce soit fait autrement que vous, tant que le résultat est là.",
    },
  },
];

export const REPONSES = ["oui", "parfois", "non"];

export const moduleParCle = (key) => MODULES.find((m) => m.key === key) || null;
export const questionsPour = (mod, profil) => mod.questions.filter((q) => q.profils.includes(profil));
export const actionsPour = (mod, profil) => mod.actions.filter((a) => a.profils.includes(profil));

// Bonne réponse = 2 points, « Parfois » = 1, mauvaise = 0. Note 1 à 5 selon le pourcentage.
export function noterQuestionnaire(mod, profil, reponses) {
  const qs = questionsPour(mod, profil);
  let points = 0;
  for (const q of qs) {
    const r = reponses[q.key];
    if (r === q.bonne) points += 2;
    else if (r === "parfois") points += 1;
  }
  const max = qs.length * 2;
  const pct = max ? Math.round((points / max) * 100) : 0;
  const note = pct < 20 ? 1 : pct < 40 ? 2 : pct < 60 ? 3 : pct < 80 ? 4 : 5;
  return { points, max, pct, note };
}

// Échéance d'une action : fin de sa semaine, comptée depuis le lancement (AAAA-MM-JJ).
export function echeanceAction(lanceLe, semaine) {
  const d = new Date(lanceLe + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + semaine * 7 - 1);
  return d.toISOString().slice(0, 10);
}
