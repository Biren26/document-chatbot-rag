"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { SecondaryButton, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";

/** Shows its children to signed-out visitors and sends signed-in ones to the app. */
export function GuestOnly({ children }: { children: React.ReactNode }) {
  const { state, retry } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "authenticated") router.replace("/");
  }, [state.status, router]);

  if (state.status === "unauthenticated") return children;

  if (state.status === "unreachable") {
    return (
      <div
        role="alert"
        className="flex min-h-64 flex-col items-center justify-center gap-4 text-center text-sm text-zinc-500 dark:text-zinc-400"
      >
        <p>Can&apos;t reach the server. Check that the API is running.</p>
        <SecondaryButton onClick={retry}>Try again</SecondaryButton>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex min-h-64 items-center justify-center text-zinc-500 dark:text-zinc-400"
    >
      <Spinner className="size-6" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
