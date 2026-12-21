"use client";

import { useState } from "react";
import Link from "next/link";

import { PasswordField, TextField, isValidEmail } from "@/components/auth-form";
import { Alert, PrimaryButton, focusRing } from "@/components/ui";
import { errorText } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

type Errors = { name?: string; email?: string; password?: string };

export function RegisterForm() {
  const { register } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: Errors = {};
    if (!name.trim()) nextErrors.name = "Enter your name";
    if (!isValidEmail(email.trim())) {
      nextErrors.email = "Enter a valid email address";
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      nextErrors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
    } else if (password.length > MAX_PASSWORD_LENGTH) {
      nextErrors.password = `Use at most ${MAX_PASSWORD_LENGTH} characters`;
    }

    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      // On success <GuestOnly> redirects to the workspace.
      await register({
        full_name: name.trim(),
        email: email.trim(),
        password,
      });
    } catch (error) {
      setFormError(errorText(error));
      setSubmitting(false);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">Create your account</h1>
      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
        Upload documents and get answers with sources.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
        {formError && <Alert>{formError}</Alert>}

        <TextField
          label="Name"
          name="name"
          autoComplete="name"
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={errors.name}
          autoFocus
        />

        <TextField
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
        />

        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters`}
        />

        <PrimaryButton type="submit" loading={submitting} className="w-full">
          {submitting ? "Creating account…" : "Create account"}
        </PrimaryButton>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
        Already have an account?{" "}
        <Link
          href="/login"
          className={`rounded font-medium text-indigo-600 hover:underline dark:text-indigo-400 ${focusRing}`}
        >
          Sign in
        </Link>
      </p>
    </>
  );
}
