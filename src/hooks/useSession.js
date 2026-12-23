import { useCallback, useEffect, useState } from "react";
import { getMe, onAuthChange } from "../lib/auth";
import { garderProfilClient, profilClientGarde, oublierHorsLigne } from "../lib/horsLigne";

// Résout le rôle réel (coach ou client) côté serveur : c'est cette réponse,
// pas un choix dans l'interface, qui détermine l'espace affiché.
export function useSession() {
  const [status, setStatus] = useState("loading"); // loading | signed-out | coach | client
  const [profile, setProfile] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const me = await getMe();
      setProfile(me.profile);
      setStatus(me.role === "coach" || me.role === "client" ? me.role : "signed-out");
      // Le client retrouve son espace même sans réseau ; tout autre état efface la copie.
      if (me.role === "client") garderProfilClient(me.profile);
      else oublierHorsLigne();
    } catch (e) {
      const garde = !e.status ? profilClientGarde() : null;
      if (garde) {
        setProfile(garde);
        setStatus("client");
        return;
      }
      if (e.status === 401) oublierHorsLigne();
      setProfile(null);
      setStatus("signed-out");
    }
  }, []);

  useEffect(() => {
    refresh();
    // Retour du réseau : on revérifie la session auprès du serveur.
    window.addEventListener("online", refresh);
    const off = onAuthChange(refresh);
    return () => {
      off();
      window.removeEventListener("online", refresh);
    };
  }, [refresh]);

  return { status, profile, refreshProfile: refresh };
}
