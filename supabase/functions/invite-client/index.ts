// Edge Function : invite-client
// Appelée par le frontend (coach authentifié) pour envoyer une vraie
// invitation par e-mail à un client. Utilise la service role key,
// qui reste côté serveur (jamais exposée au navigateur).
//
// Déploiement : supabase functions deploy invite-client
// Variable requise côté client Supabase (déjà injectée automatiquement
// dans l'environnement des Edge Functions) : SUPABASE_URL,
// SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.

import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE_URL = Deno.env.get("SITE_URL") ?? "http://localhost:5173";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "Non authentifié." }, 401);
    }

    const { client_id } = await req.json();
    if (!client_id) {
      return json({ error: "client_id manquant." }, 400);
    }

    // Client "en tant que l'appelant" : sert uniquement à vérifier qui
    // fait la demande, respecte la RLS normale.
    const callerClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user },
      error: userError,
    } = await callerClient.auth.getUser();
    if (userError || !user) {
      return json({ error: "Session invalide." }, 401);
    }

    // Vérifie que la ligne client appartient bien à ce coach (RLS
    // s'applique ici puisqu'on utilise le client "appelant").
    const { data: clientRow, error: clientError } = await callerClient
      .from("clients")
      .select("id, email, nom, coach_id, user_id")
      .eq("id", client_id)
      .single();

    if (clientError || !clientRow) {
      return json({ error: "Client introuvable ou accès refusé." }, 404);
    }
    if (clientRow.user_id) {
      return json({ error: "Ce client a déjà activé son compte." }, 409);
    }

    // Client admin (service role) : seul habilité à envoyer une invitation.
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(
      clientRow.email,
      {
        data: { role: "client", client_id: clientRow.id },
        redirectTo: `${SITE_URL}/activer`,
      }
    );

    if (inviteError) {
      return json({ error: inviteError.message }, 500);
    }

    await adminClient.from("clients").update({ invited_at: new Date().toISOString() }).eq("id", client_id);

    return json({ ok: true });
  } catch (err) {
    return json({ error: String(err) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
