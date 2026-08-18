// Un artifact ne peut pas envoyer de vrais messages/appels tout seul.
// En attendant l'intégration Twilio (itération suivante), on ouvre
// l'app de messagerie du coach avec le message déjà rédigé.
function cleanPhone(phone) {
  return (phone || "").replace(/[^\d+]/g, "");
}
export function waLink(phone, text) {
  const digits = cleanPhone(phone).replace("+", "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
export function smsLink(phone, text) {
  return `sms:${cleanPhone(phone)}?&body=${encodeURIComponent(text)}`;
}
export function telLink(phone) {
  return `tel:${cleanPhone(phone)}`;
}
export function buildReminderMessage(client) {
  const firstName = client.nom.split(" ")[0];
  if (client.statut === "attention") {
    return `Bonjour ${firstName}, ça fait un moment qu'on ne s'est pas parlé ! On cale un point pour la suite de votre accompagnement sur "${client.focus}" ? Répondez-moi vos disponibilités.`;
  }
  return `Bonjour ${firstName}, petit rappel : n'oubliez pas votre point d'étape sur "${client.focus}" avant notre prochaine séance. À bientôt !`;
}
