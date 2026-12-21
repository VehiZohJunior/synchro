import { useCallback, useEffect, useState } from "react";
import { getMe, onAuthChange } from "../lib/auth";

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
    } catch {
      setProfile(null);
      setStatus("signed-out");
    }
  }, []);

  useEffect(() => {
    refresh();
    return onAuthChange(refresh);
  }, [refresh]);

  return { status, profile, refreshProfile: refresh };
}
