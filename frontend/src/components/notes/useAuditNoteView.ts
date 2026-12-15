"use client";

import { useEffect, useRef } from "react";
import { api } from "@/lib/api";

/**
 * Opening a clinical note is an audited read (`note.viewed`). The editor loads notes through the list
 * call, so this records one view per note per visit to the screen, not one per refetch or save.
 */
export function useAuditNoteView(noteId: string | undefined) {
  const seen = useRef(new Set<string>());
  useEffect(() => {
    if (!noteId || seen.current.has(noteId)) return;
    seen.current.add(noteId);
    api.notes.get(noteId).catch(() => undefined);
  }, [noteId]);
}
