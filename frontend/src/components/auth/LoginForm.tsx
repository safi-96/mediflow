"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { RoleBadge } from "@/components/layout/RoleBadge";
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
import { Separator } from "@/components/ui/separator";
import { isApiError } from "@/lib/api";
import { QUICK_LOGINS, useAuth } from "@/lib/auth";
import { safeNextPath } from "@/lib/rbac";

const LoginSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
type LoginValues = z.infer<typeof LoginSchema>;

/** Demo only: the mock backend accepts any non-empty password for seeded accounts. */
const DEMO_PASSWORD = "demo-password";

export function LoginForm() {
  const { user, role, login } = useAuth();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null); // "form" or the quick-login email

  const form = useForm<LoginValues>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: "", password: "" },
  });

  // Once a session exists (just logged in, or already logged in), leave this page.
  useEffect(() => {
    if (user && role) router.replace(safeNextPath(next, role));
  }, [user, role, next, router]);

  async function attempt(email: string, password: string, key: string) {
    setError(null);
    setPending(key);
    try {
      await login(email, password);
      // Next keeps this page mounted (hidden) after we navigate away, so never leave typed
      // credentials or a "signing in" state behind for the next visit.
      form.reset();
    } catch (e) {
      setError(isApiError(e) ? e.message : "Something went wrong. Please try again.");
    } finally {
      setPending(null);
    }
  }

  // Disabled while a request is running, and while we redirect after a successful login.
  const busy = pending !== null || !!user;

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">Sign in</CardTitle>
        <CardDescription>Welcome back. Use a demo account or your own email.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <section aria-labelledby="quick-login-heading" className="space-y-2">
          <h2 id="quick-login-heading" className="text-sm font-medium">
            Demo quick login
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {QUICK_LOGINS.map((q) => (
              <Button
                key={q.role}
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => attempt(q.email, DEMO_PASSWORD, q.email)}
                className="h-auto flex-col items-start gap-1 px-3 py-2 text-left whitespace-normal"
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <RoleBadge role={q.role} />
                  {pending === q.email && (
                    <Loader2 className="size-4 animate-spin" aria-label="Signing in" />
                  )}
                </span>
                <span className="text-sm font-medium">{q.name}</span>
                <span className="text-xs font-normal text-muted-foreground">{q.blurb}</span>
              </Button>
            ))}
          </div>
        </section>

        <div className="flex items-center gap-3">
          <Separator className="flex-1" />
          <span className="text-xs text-muted-foreground">or sign in with email</span>
          <Separator className="flex-1" />
        </div>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit((v) => attempt(v.email, v.password, "form"))}
            className="space-y-4"
            noValidate
          >
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
              >
                {error}
              </p>
            )}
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
                    <Input type="password" autoComplete="current-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full" size="lg" disabled={busy}>
              {pending === "form" && <Loader2 className="animate-spin" aria-hidden />}
              Sign in
            </Button>
          </form>
        </Form>

        <p className="text-center text-sm text-muted-foreground">
          New patient?{" "}
          <Link
            href="/register"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
