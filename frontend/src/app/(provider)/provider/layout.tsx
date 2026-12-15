import type { ReactNode } from "react";
import { RoleLayout } from "@/components/layout/RoleLayout";

export default function Layout({ children }: { children: ReactNode }) {
  return <RoleLayout roles={["provider"]}>{children}</RoleLayout>;
}
