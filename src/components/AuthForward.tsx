"use client";

import { useEffect } from "react";

/**
 * When Supabase sends a sign-in link back to the site's front page (its fallback address),
 * pass the link's details on to the journal, which finishes signing in.
 */
export function AuthForward() {
  useEffect(() => {
    const { search, hash } = window.location;
    if (/access_token=|error=|error_description=/.test(hash) || /[?&](code|error)=/.test(search)) {
      window.location.replace(`/journal${search}${hash}`);
    }
  }, []);
  return null;
}
