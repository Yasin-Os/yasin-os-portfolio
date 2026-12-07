import { supabase } from "@/integrations/supabase/client";

export const GALLERY_QUERY_KEY = ["gallery_images"] as const;

const GALLERY_FETCH_TIMEOUT_MS = 5000;

export type GalleryImage = {
  id: string;
  image_url: string;
  caption: string | null;
};

function timeoutSignal(): AbortSignal | undefined {
  return typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
    ? AbortSignal.timeout(GALLERY_FETCH_TIMEOUT_MS)
    : undefined;
}

/** Fetch Visual Journey gallery photos ordered by sort_order, with a 5s abort timeout. */
export async function fetchGalleryImages(): Promise<GalleryImage[]> {
  let query = supabase
    .from("gallery_images")
    .select("id, image_url, caption")
    .order("sort_order");
  const signal = timeoutSignal();
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;
  return (data as GalleryImage[] | null) ?? [];
}
