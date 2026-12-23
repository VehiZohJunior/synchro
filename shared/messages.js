// Messages entre le client et son consultant : règles partagées (appareil et serveur).
export const MAX_MESSAGE = 2000;
export const MAX_MESSAGES_PAR_CLIENT = 20000;

/** Messages de l'autre, non supprimés, arrivés après ce que `lecteur` a déjà lu. */
export function nonLus(messages, lu, lecteur) {
  const depuis = lu?.[lecteur] || "";
  return messages.filter((m) => m.auteur !== lecteur && !m.supprime && m.created_at && m.created_at > depuis);
}
