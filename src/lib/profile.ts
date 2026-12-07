import { supabase } from "@/integrations/supabase/client";
import fallbackJson from "@/data/profile-fallback.json";

export const PROFILE_QUERY_KEY = ["profile"] as const;

/** Abort a Supabase request that hangs (e.g. paused project) so SSR/clients fall back quickly. */
const PROFILE_FETCH_TIMEOUT_MS = 5000;

export type Profile = {
  name: string;
  title: string | null;
  bio: string | null;
  avatar_url: string | null;
  typing_arabic: string;
  typing_bangla: string;
  who_focus: string;
  who_personality: string;
  who_favourite_book: string;
  who_interests: string[];
};

export type ProfileOg = {
  og_title: string;
  og_description: string;
  og_image: string | null;
  avatar_url: string | null;
};

export type ProfileFallback = Profile &
  ProfileOg & {
    tagline: string;
    greeting_arabic: string;
    rank: string;
    status: string;
    hobbies: string[];
  };

/** Static, repo-backed copy of the profile row. Use ONLY when the Supabase fetch fails. */
export const PROFILE_FALLBACK: ProfileFallback = fallbackJson as ProfileFallback;

function timeoutSignal(): AbortSignal | undefined {
  return typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
    ? AbortSignal.timeout(PROFILE_FETCH_TIMEOUT_MS)
    : undefined;
}

/**
 * Fetch the public profile fields shown on the homepage.
 * Throws on failure so callers (TanStack Query) can decide to use PROFILE_FALLBACK.
 * Resolves to null when Supabase responds successfully but has no row.
 */
export async function fetchProfile(): Promise<Profile | null> {
  let query = supabase
    .from("profile")
    .select("name, title, bio, avatar_url, typing_arabic, typing_bangla, who_focus, who_personality, who_favourite_book, who_interests")
    .limit(1);
  const signal = timeoutSignal();
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return (data as Profile | null) ?? null;
}

/**
 * Fetch OG/share fields for the homepage <head>. Never throws:
 * returns null on success-without-row, or PROFILE_FALLBACK's OG fields when Supabase fails.
 */
export async function fetchProfileOg(): Promise<ProfileOg | null> {
  try {
    let query = supabase.from("profile").select("og_title, og_description, og_image, avatar_url").limit(1);
    const signal = timeoutSignal();
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query.maybeSingle();
    if (error) throw error;
    return data ?? null;
  } catch (err) {
    console.error("[profile] Supabase OG fetch failed, using static fallback", err);
    const { og_title, og_description, og_image, avatar_url } = PROFILE_FALLBACK;
    return { og_title, og_description, og_image, avatar_url };
  }
}
