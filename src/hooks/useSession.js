import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

// Résout la session Supabase + le rôle réel de l'utilisateur (coach ou
// client) en interrogeant les tables métier. C'est cette résolution,
// pas un simple choix dans l'UI, qui détermine l'espace affiché.
export function useSession() {
  const [status, setStatus] = useState("loading"); // loading | signed-out | coach | client
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null); // { id: coachId } ou la ligne clients

  useEffect(() => {
    let alive = true;

    async function resolveRole(currentSession) {
      if (!currentSession) {
        if (alive) {
          setSession(null);
          setProfile(null);
          setStatus("signed-out");
        }
        return;
      }
      const uid = currentSession.user.id;

      const { data: coachRow } = await supabase.from("coaches").select("*").eq("id", uid).maybeSingle();
      if (!alive) return;
      if (coachRow) {
        setSession(currentSession);
        setProfile(coachRow);
        setStatus("coach");
        return;
      }

      const { data: clientRow } = await supabase.from("clients").select("*").eq("user_id", uid).maybeSingle();
      if (!alive) return;
      if (clientRow) {
        setSession(currentSession);
        setProfile(clientRow);
        setStatus("client");
        return;
      }

      // Compte authentifié mais pas encore relié (edge case transitoire
      // juste après l'activation, le trigger DB n'a pas encore couru).
      setSession(currentSession);
      setProfile(null);
      setStatus("signed-out");
    }

    supabase.auth.getSession().then(({ data }) => resolveRole(data.session));

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      resolveRole(newSession);
    });

    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const refreshProfile = async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      const uid = data.session.user.id;
      const { data: coachRow } = await supabase.from("coaches").select("*").eq("id", uid).maybeSingle();
      if (coachRow) return setProfile(coachRow);
      const { data: clientRow } = await supabase.from("clients").select("*").eq("user_id", uid).maybeSingle();
      if (clientRow) return setProfile(clientRow);
    }
  };

  return { status, session, profile, refreshProfile };
}
