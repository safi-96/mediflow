import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Create account · MediFlow" };

export default function RegisterPage() {
  return <RegisterForm />;
}
