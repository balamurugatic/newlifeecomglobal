import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Long enough to finish a long lesson, short enough that a copied link dies.
const LINK_LIFETIME_SECONDS = 4 * 60 * 60;

/**
 * Returns a short-lived, signed-in-only link for an uploaded training video.
 * The link is issued only to a viewer the storage rules allow, so the file
 * cannot be opened by pasting a permanent public address.
 */
export function useTrainingVideoUrl(storagePath: string | null | undefined): string {
  const [url, setUrl] = useState("");

  useEffect(() => {
    let cancelled = false;
    setUrl("");
    if (!storagePath) return;
    supabase.storage
      .from("training-videos")
      .createSignedUrl(storagePath, LINK_LIFETIME_SECONDS)
      .then(({ data }) => {
        if (!cancelled) setUrl(data?.signedUrl ?? "");
      });
    return () => {
      cancelled = true;
    };
  }, [storagePath]);

  return url;
}
