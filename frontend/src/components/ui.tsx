import { CircleAlert, Info, LoaderCircle, MessagesSquare } from "lucide-react";

export function Spinner({ className = "size-4" }: { className?: string }) {
  return (
    <LoaderCircle
      aria-hidden="true"
      className={`animate-spin ${className}`}
    />
  );
}

export function FullScreenStatus({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="status"
      className="flex h-dvh flex-col items-center justify-center gap-4 px-6 text-center text-sm text-zinc-500 dark:text-zinc-400"
    >
      {children}
    </div>
  );
}

export function Brand({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold ${className}`}>
      <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
        <MessagesSquare aria-hidden="true" className="size-4.5" />
      </span>
      DocChat
    </span>
  );
}

export function Alert({
  tone = "error",
  children,
}: {
  tone?: "error" | "info";
  children: React.ReactNode;
}) {
  const styles =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
      : "border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200";
  const Icon = tone === "error" ? CircleAlert : Info;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${styles}`}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-zinc-950";

export function PrimaryButton({
  loading = false,
  className = "",
  children,
  ...props
}: React.ComponentProps<"button"> & { loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60 ${focusRing} ${className}`}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function SecondaryButton({
  className = "",
  children,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-zinc-300 px-3 text-sm font-medium transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800 ${focusRing} ${className}`}
    >
      {children}
    </button>
  );
}
