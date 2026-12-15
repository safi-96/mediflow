"use client";

import { format, parseISO } from "date-fns";
import { FilePenLine, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth";
import { useAppointments, useDirectory, useStartAiNote } from "@/lib/hooks";

const NONE = "none";

/** "Generate AI note draft" for a visit with this patient. Opens the note editor when ready. */
export function StartNoteCard({ patientId }: { patientId: string }) {
  const router = useRouter();
  const { user, can } = useAuth();
  const dir = useDirectory();
  const appts = useAppointments({ patientId });
  const start = useStartAiNote();
  const [choice, setChoice] = useState(NONE);

  const mine = useMemo(() => {
    const me = dir.providers.find((p) => p.userId === user?.id);
    return (appts.data ?? [])
      .filter((a) => a.providerId === me?.id && a.status !== "cancelled" && a.status !== "no_show")
      .sort((a, b) => b.start.localeCompare(a.start));
  }, [appts.data, dir.providers, user?.id]);

  const items = useMemo(
    () => [
      { value: NONE, label: "No specific visit" },
      ...mine.map((a) => ({
        value: a.id,
        label: `${format(parseISO(a.start), "MMM d, h:mm a")}${a.reason ? ` · ${a.reason}` : ""}`,
      })),
    ],
    [mine],
  );

  if (!can("ai.generate_draft")) return null;

  async function go() {
    try {
      const r = await start.mutateAsync({
        patientId,
        ...(choice !== NONE ? { appointmentId: choice } : {}),
      });
      if (r.reused) toast.info("A note already exists for this visit, so we opened it.");
      else toast.success("AI draft created. Review it before approving.");
      router.push(`/provider/encounters/${r.encounterId}/note`);
    } catch (e) {
      toast.error(errorMessage(e, "We couldn't create the draft."));
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-white/75 p-4 backdrop-blur sm:flex-row sm:items-end">
      <div className="min-w-0 flex-1 space-y-1.5">
        <label htmlFor="start-note-visit" className="text-sm font-medium">
          Create a note draft for
        </label>
        <Select value={choice} onValueChange={(v) => v && setChoice(v)} items={items}>
          <SelectTrigger id="start-note-visit" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((i) => (
              <SelectItem key={i.value} value={i.value}>
                {i.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button
        data-testid="generate-draft"
        onClick={go}
        disabled={start.isPending}
        className="bg-brand shine"
      >
        {start.isPending ? (
          <FilePenLine className="animate-pulse motion-reduce:animate-none" aria-hidden />
        ) : (
          <Sparkles aria-hidden />
        )}
        {start.isPending ? "Writing draft…" : "Generate AI draft"}
      </Button>
    </div>
  );
}
