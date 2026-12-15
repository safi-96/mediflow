import { Construction } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { findNavItem } from "@/lib/nav";

/** Temporary page so every nav link resolves. Replaced by the real screen in a later step. */
export function NavPlaceholder({ href }: { href: string }) {
  const item = findNavItem(href);
  return (
    <>
      <PageHeader title={item?.label ?? "Page"} description={item?.description} />
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
            {item ? (
              <item.icon className="size-6" aria-hidden />
            ) : (
              <Construction className="size-6" aria-hidden />
            )}
          </span>
          <h2 className="text-lg font-medium">Coming soon</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            This screen is a placeholder. It gets built in{" "}
            <strong>{item?.builtIn ?? "a later step"}</strong>.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
