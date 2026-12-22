// Ouvre WhatsApp, les SMS ou le téléphone du consultant avec le message déjà rédigé (gratuit, aucun envoi automatique).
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
  const sujet = client.focus ? ` sur « ${client.focus} »` : "";
  if (client.statut === "attention") {
    return `Bonjour ${firstName}, cela fait un moment que nous n'avons pas fait le point. Pouvons-nous fixer un rendez-vous pour avancer${sujet} ? Dites-moi vos disponibilités.`;
  }
  const prochaine = client.prochaine_seance && client.prochaine_seance !== "Non planifiée" ? ` (${client.prochaine_seance})` : "";
  return `Bonjour ${firstName}, petit rappel avant notre prochaine séance${prochaine} : pensez à avancer sur les actions de votre plan. À bientôt !`;
}
