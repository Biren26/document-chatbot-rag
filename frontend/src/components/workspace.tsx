"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Menu, SquarePen } from "lucide-react";

import { ChatPanel } from "@/components/chat-panel";
import { Sidebar } from "@/components/sidebar";
import {
  Brand,
  FullScreenStatus,
  SecondaryButton,
  Spinner,
  focusRing,
} from "@/components/ui";
import type { User } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useChat } from "@/lib/use-chat";
import { useDocuments } from "@/lib/use-documents";

export function Workspace() {
  const { state, retry, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "unauthenticated") router.replace("/login");
  }, [state.status, router]);

  if (state.status === "unreachable") {
    return (
      <FullScreenStatus>
        <p>Can&apos;t reach the server. Check that the API is running.</p>
        <SecondaryButton onClick={retry}>Try again</SecondaryButton>
      </FullScreenStatus>
    );
  }

  if (state.status !== "authenticated") {
    return (
      <FullScreenStatus>
        <Spinner className="size-6" />
        <span className="sr-only">Loading</span>
      </FullScreenStatus>
    );
  }

  // Keyed by user so nothing carries over when a different account signs in.
  return <Shell key={state.user.id} user={state.user} onLogout={logout} />;
}

function Shell({ user, onLogout }: { user: User; onLogout: () => void }) {
  const documents = useDocuments();
  const chat = useChat();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSidebarOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  return (
    <div className="flex h-dvh overflow-hidden">
      {sidebarOpen && (
        <div
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
        />
      )}

      <Sidebar
        user={user}
        documents={documents}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={onLogout}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-zinc-200 px-3 md:px-6 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open documents panel"
            aria-controls="documents-sidebar"
            aria-expanded={sidebarOpen}
            className={`flex size-9 items-center justify-center rounded-lg hover:bg-zinc-100 md:hidden dark:hover:bg-zinc-800 ${focusRing}`}
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>

          <Brand className="md:hidden" />
          <h1 className="hidden text-sm font-semibold md:block">Chat</h1>

          <SecondaryButton
            onClick={chat.reset}
            disabled={chat.messages.length === 0}
            className="ml-auto"
          >
            <SquarePen aria-hidden="true" className="size-4" />
            New chat
          </SecondaryButton>
        </header>

        <ChatPanel
          chat={chat}
          documents={documents.documents}
          onUpload={documents.upload}
        />
      </main>
    </div>
  );
}
