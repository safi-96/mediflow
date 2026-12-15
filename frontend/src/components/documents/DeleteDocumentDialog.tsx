"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ErrorMessageBox } from "@/components/common/ErrorMessageBox";
import { errorMessage } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDeleteDocument } from "@/lib/hooks";
import type { PatientDocument } from "@/types";

/** Asks first: deleting removes the file itself (the audit trail stays). */
export function DeleteDocumentDialog({
  document: doc,
  onClose,
}: {
  document: PatientDocument | null;
  onClose: () => void;
}) {
  const remove = useDeleteDocument();
  const [error, setError] = useState<string>();

  async function confirm() {
    if (!doc) return;
    setError(undefined);
    try {
      await remove.mutateAsync(doc.id);
      toast.success("Document deleted");
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Dialog
      open={!!doc}
      onOpenChange={(o) => {
        if (!o && !remove.isPending) {
          setError(undefined);
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this document?</DialogTitle>
          <DialogDescription>
            <span className="font-medium break-all text-foreground">{doc?.fileName}</span> will be
            removed and your care team will no longer see it. This can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>
        <ErrorMessageBox message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={remove.isPending}>
            Keep it
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={remove.isPending}>
            {remove.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Delete document
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
