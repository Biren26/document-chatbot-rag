"use client";

import { useState } from "react";
import Link from "next/link";

import { PasswordField, TextField, isValidEmail } from "@/components/auth-form";
import { Alert, PrimaryButton, focusRing } from "@/components/ui";
import { errorText } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export function LoginForm() {
  const { login, sessionExpired } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {},
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: typeof errors = {};
    if (!isValidEmail(email.trim())) {
      nextErrors.email = "Enter a valid email address";
    }
    if (!password) nextErrors.password = "Enter your password";

    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      // On success <GuestOnly> redirects to the workspace.
      await login(email.trim(), password);
    } catch (error) {
      setFormError(errorText(error));
      setSubmitting(false);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">Welcome back</h1>
      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
        Sign in to chat with your documents.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
        {sessionExpired && !formError && (
          <Alert tone="info">Your session expired. Please sign in again.</Alert>
        )}
        {formError && <Alert>{formError}</Alert>}

        <TextField
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
          autoFocus
        />

        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
        />

        <PrimaryButton type="submit" loading={submitting} className="w-full">
          {submitting ? "Signing in…" : "Sign in"}
        </PrimaryButton>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
        New here?{" "}
        <Link
          href="/register"
          className={`rounded font-medium text-indigo-600 hover:underline dark:text-indigo-400 ${focusRing}`}
        >
          Create an account
        </Link>
      </p>
    </>
  );
}
