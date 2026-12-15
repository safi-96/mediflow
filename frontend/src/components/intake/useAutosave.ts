"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { api } from "@/lib/api";
import { qk } from "@/lib/hooks";
import type { IntakeData } from "@/types";

export type SaveState =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "saving" }
  | { kind: "saved"; at: Date }
  | { kind: "error"; message: string };

/**
 * Debounced draft autosave. Saves only after the patient changes something (so just opening the
 * form never creates a draft), never two saves at once, and flushes when the screen is left.
 */
export function useAutosave(
  form: UseFormReturn<IntakeData>,
  {
    patientId,
    appointmentId,
    delayMs = 900,
  }: { patientId: string; appointmentId?: string; delayMs?: number },
) {
  const qc = useQueryClient();
  const [state, setState] = useState<SaveState>({ kind: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = useRef(false);
  const saving = useRef(false);
  const queued = useRef(false);
  const stopped = useRef(false);

  const save = useCallback(async () => {
    if (stopped.current) return;
    if (saving.current) {
      queued.current = true; // another change arrived mid-save: go again once this one lands
      return;
    }
    saving.current = true;
    try {
      do {
        queued.current = false;
        dirty.current = false;
        setState({ kind: "saving" });
        try {
          const saved = await api.intake.saveDraft({
            patientId,
            appointmentId,
            data: form.getValues(),
          });
          if (!stopped.current) qc.setQueryData(qk.intake.form(patientId, appointmentId), saved);
          setState({ kind: "saved", at: new Date() });
        } catch (e) {
          dirty.current = true;
          setState({
            kind: "error",
            message: e instanceof Error ? e.message : "We couldn't save your answers.",
          });
          break;
        }
      } while (queued.current && !stopped.current);
    } finally {
      saving.current = false;
    }
  }, [patientId, appointmentId, form, qc]);

  useEffect(() => {
    stopped.current = false;
    const unsubscribe = form.subscribe({
      formState: { values: true },
      callback: () => {
        dirty.current = true;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => void save(), delayMs);
        setState((s) => (s.kind === "saving" ? s : { kind: "pending" }));
      },
    });
    return () => {
      unsubscribe();
      clearTimeout(timer.current);
      if (dirty.current) void save(); // leaving the page: don't lose the last keystrokes
    };
  }, [form, save, delayMs]);

  /** Stop autosaving for good (called right before the final submit locks the form). */
  const stop = useCallback(() => {
    stopped.current = true;
    clearTimeout(timer.current);
    dirty.current = false;
  }, []);

  return { state, saveNow: save, stop };
}
