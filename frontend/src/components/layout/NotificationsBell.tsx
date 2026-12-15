"use client";

import { formatDistanceToNow } from "date-fns";
import {
  Bell,
  BellRing,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  CheckCheck,
  ClipboardCheck,
  FileCheck2,
  Info,
  ShieldCheck,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { errorMessage } from "@/components/common/ErrorState";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Notification, NotificationType } from "@/types";

const VISUALS: Record<NotificationType, { icon: LucideIcon; tone: string }> = {
  appointment_booked: { icon: CalendarPlus, tone: "from-emerald-400 to-teal-600" },
  appointment_rescheduled: { icon: CalendarClock, tone: "from-sky-400 to-indigo-600" },
  appointment_cancelled: { icon: CalendarX2, tone: "from-rose-400 to-fuchsia-600" },
  appointment_status_changed: { icon: CalendarCheck, tone: "from-teal-400 to-cyan-600" },
  intake_submitted: { icon: ClipboardCheck, tone: "from-cyan-400 to-blue-600" },
  document_processed: { icon: FileCheck2, tone: "from-indigo-400 to-violet-600" },
  note_ready_for_review: { icon: Stethoscope, tone: "from-violet-400 to-fuchsia-600" },
  eligibility_checked: { icon: ShieldCheck, tone: "from-amber-400 to-orange-500" },
  system: { icon: Info, tone: "from-slate-400 to-slate-600" },
};

const SHOWN = 10;

/** Header bell: unread count, latest notifications, mark read on click, mark all read. */
export function NotificationsBell() {
  const router = useRouter();
  const { data, isLoading, isError } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const items = data ?? [];
  const unread = items.filter((n) => !n.read).length;

  async function open(n: Notification) {
    if (!n.read) {
      try {
        await markRead.mutateAsync(n.id);
      } catch {
        /* reading is best-effort; still navigate */
      }
    }
    if (n.link) router.push(n.link);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "relative")}
      >
        {unread ? <BellRing aria-hidden className="animate-in zoom-in-50" /> : <Bell aria-hidden />}
        {unread > 0 && (
          <span
            data-testid="unread-count"
            aria-hidden
            className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-fuchsia-600 px-1 text-[0.65rem] leading-none font-bold text-white shadow-[0_0_0_2px_white]"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[26rem] max-w-[calc(100vw-1.5rem)] p-0">
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="p-0 font-heading text-sm font-semibold text-foreground">
              Notifications
              {unread > 0 && (
                <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  {unread} new
                </span>
              )}
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          {unread > 0 && (
            <Button
              variant="ghost"
              size="xs"
              disabled={markAll.isPending}
              onClick={async () => {
                try {
                  await markAll.mutateAsync();
                } catch (e) {
                  toast.error(errorMessage(e));
                }
              }}
            >
              <CheckCheck aria-hidden />
              Mark all read
            </Button>
          )}
        </div>

        <div className="max-h-[min(26rem,70vh)] overflow-y-auto p-1.5">
          {isLoading ? (
            <div className="space-y-2 p-2" aria-busy="true">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-14 rounded-xl" />
              ))}
            </div>
          ) : isError ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">
              Couldn&apos;t load notifications. Try again in a moment.
            </p>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-3 py-10 text-center">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Bell className="size-5" aria-hidden />
              </span>
              <p className="text-sm font-medium">You&apos;re all caught up</p>
              <p className="text-xs text-muted-foreground">
                Booking and appointment updates will show up here.
              </p>
            </div>
          ) : (
            items.slice(0, SHOWN).map((n) => {
              const v = VISUALS[n.type] ?? VISUALS.system;
              return (
                <DropdownMenuItem
                  key={n.id}
                  onClick={() => void open(n)}
                  className={cn(
                    "items-start gap-3 rounded-xl p-2.5",
                    !n.read && "bg-primary/[0.06]",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm",
                      v.tone,
                    )}
                  >
                    <v.icon className="size-4.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">{n.title}</span>
                      {!n.read && (
                        <>
                          <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden />
                          <span className="sr-only">unread</span>
                        </>
                      )}
                    </span>
                    <span className="line-clamp-2 text-xs text-muted-foreground">{n.message}</span>
                    <span className="mt-0.5 block text-[0.7rem] text-muted-foreground/80">
                      {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                    </span>
                  </span>
                </DropdownMenuItem>
              );
            })
          )}
        </div>
        {items.length > SHOWN && (
          <p className="border-t px-4 py-2 text-center text-xs text-muted-foreground">
            Showing the latest {SHOWN} of {items.length}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
