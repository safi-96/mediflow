"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { isApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/rbac";

const RegisterFormSchema = z
  .object({
    givenName: z.string().trim().min(1, "Enter your first name"),
    familyName: z.string().trim().min(1, "Enter your last name"),
    email: z.email("Enter a valid email address"),
    password: z.string().min(8, "Use at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
type RegisterValues = z.infer<typeof RegisterFormSchema>;

export function RegisterForm() {
  const { user, role, register } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<RegisterValues>({
    resolver: zodResolver(RegisterFormSchema),
    defaultValues: { givenName: "", familyName: "", email: "", password: "", confirmPassword: "" },
  });

  // A brand-new patient goes straight to the demographics wizard. Anyone who was already signed in
  // and just opened this page goes to their normal home instead.
  const justRegistered = useRef(false);
  useEffect(() => {
    if (!user || !role) return;
    router.replace(justRegistered.current ? "/portal/demographics" : ROLE_HOME[role]);
    justRegistered.current = false;
  }, [user, role, router]);

  async function onSubmit(v: RegisterValues) {
    setError(null);
    setSubmitting(true);
    justRegistered.current = true;
    try {
      await register({
        givenName: v.givenName,
        familyName: v.familyName,
        email: v.email,
        password: v.password,
      });
      toast.success("Account created. Let's finish your profile.");
      // This page stays mounted (hidden) after navigating away, so clear typed values.
      form.reset();
    } catch (e) {
      justRegistered.current = false;
      setError(isApiError(e) ? e.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="gradient-border w-full max-w-lg">
      <CardHeader>
        <CardTitle className="font-heading text-2xl">Create your patient account</CardTitle>
        <CardDescription>
          Demo only. Use made-up details, never real personal or health information.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <Form {...form}>
          <form onSubmit={(e) => form.handleSubmit(onSubmit)(e)} className="space-y-4" noValidate>
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
              >
                {error}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="givenName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>First name</FormLabel>
                    <FormControl>
                      <Input autoComplete="given-name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="familyName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Last name</FormLabel>
                    <FormControl>
                      <Input autoComplete="family-name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="new-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="confirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Confirm password</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="new-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full" size="lg" disabled={submitting || !!user}>
              {submitting && <Loader2 className="animate-spin" aria-hidden />}
              Create account
            </Button>
          </form>
        </Form>
        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
