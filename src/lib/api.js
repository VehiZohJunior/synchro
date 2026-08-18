import { supabase } from "./supabaseClient";

function must(result) {
  if (result.error) throw result.error;
  return result.data;
}

/* ---------------- tasks ---------------- */
export async function fetchTasks(ownerType, ownerId) {
  return must(
    await supabase
      .from("tasks")
      .select("*")
      .eq("owner_type", ownerType)
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false })
  );
}
export async function addTask(ownerType, ownerId, titre, priorite = "moyenne") {
  return must(
    await supabase
      .from("tasks")
      .insert({ owner_type: ownerType, owner_id: ownerId, titre, priorite })
      .select()
      .single()
  );
}
export async function toggleTask(id, fait) {
  return must(await supabase.from("tasks").update({ fait }).eq("id", id).select().single());
}
export async function removeTask(id) {
  must(await supabase.from("tasks").delete().eq("id", id));
}

/* ---------------- habits ---------------- */
export async function fetchHabits(ownerType, ownerId) {
  return must(
    await supabase
      .from("habits")
      .select("*")
      .eq("owner_type", ownerType)
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: true })
  );
}
export async function addHabit(ownerType, ownerId, nom, couleur) {
  return must(
    await supabase
      .from("habits")
      .insert({ owner_type: ownerType, owner_id: ownerId, nom, couleur })
      .select()
      .single()
  );
}
export async function setHabitDone(habit, doneToday) {
  const serie = doneToday ? habit.serie + 1 : Math.max(0, habit.serie - 1);
  return must(
    await supabase
      .from("habits")
      .update({ fait_aujourd_hui: doneToday, serie })
      .eq("id", habit.id)
      .select()
      .single()
  );
}
export async function removeHabit(id) {
  must(await supabase.from("habits").delete().eq("id", id));
}

/* ---------------- clients (côté coach) ---------------- */
export async function fetchClients(coachId) {
  return must(
    await supabase.from("clients").select("*").eq("coach_id", coachId).order("created_at", { ascending: true })
  );
}
export async function addClient(coachId, { nom, email, telephone, focus }) {
  return must(
    await supabase
      .from("clients")
      .insert({ coach_id: coachId, nom, email, telephone: telephone || "", focus: focus || "" })
      .select()
      .single()
  );
}
export async function updateClient(id, patch) {
  return must(await supabase.from("clients").update(patch).eq("id", id).select().single());
}
export async function inviteClient(clientId) {
  const { data, error } = await supabase.functions.invoke("invite-client", {
    body: { client_id: clientId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

/* ---------------- clients (côté client connecté) ---------------- */
export async function fetchOwnClient(userId) {
  const { data, error } = await supabase.from("clients").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data;
}
export async function updateOwnClient(id, patch) {
  return must(await supabase.from("clients").update(patch).eq("id", id).select().single());
}

/* ---------------- notes ---------------- */
export async function fetchClientNote(clientId) {
  const { data, error } = await supabase.from("client_notes").select("*").eq("client_id", clientId).maybeSingle();
  if (error) throw error;
  return data;
}
export async function upsertClientNote(clientId, noteClient) {
  return must(
    await supabase
      .from("client_notes")
      .upsert({ client_id: clientId, note_client: noteClient, updated_at: new Date().toISOString() })
      .select()
      .single()
  );
}
export async function fetchCoachPrivateNote(clientId) {
  const { data, error } = await supabase
    .from("coach_client_notes")
    .select("*")
    .eq("client_id", clientId)
    .maybeSingle();
  if (error) throw error;
  return data;
}
export async function upsertCoachPrivateNote(clientId, notePrivee) {
  return must(
    await supabase
      .from("coach_client_notes")
      .upsert({ client_id: clientId, note_privee: notePrivee, updated_at: new Date().toISOString() })
      .select()
      .single()
  );
}

/* ---------------- focus sessions ---------------- */
export async function logFocusSession(coachId, dureeMinutes) {
  return must(
    await supabase
      .from("focus_sessions")
      .insert({ coach_id: coachId, duree_minutes: dureeMinutes })
      .select()
      .single()
  );
}
export async function fetchTodaySessionCount(coachId) {
  const today = new Date().toISOString().slice(0, 10);
  const { count, error } = await supabase
    .from("focus_sessions")
    .select("id", { count: "exact", head: true })
    .eq("coach_id", coachId)
    .eq("date", today);
  if (error) throw error;
  return count ?? 0;
}
