
import { supabase } from "@/lib/supabase";

export async function getPlayerSession() {
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();

  if (sessionError) throw sessionError;

  if (sessionData.session) {
    return sessionData.session.user;
  }

  const { data, error } =
    await supabase.auth.signInAnonymously();

  if (error) throw error;

  if (!data.user) {
    throw new Error("Could not create player session.");
  }

  return data.user;
}
