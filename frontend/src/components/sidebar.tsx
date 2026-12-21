"use client";

import { useState } from "react";
import { FileText, LogOut, Trash2, Upload, X } from "lucide-react";

import { Alert, Brand, SecondaryButton, Spinner, focusRing } from "@/components/ui";
import { UploadButton } from "@/components/upload-button";
import type { DocumentItem, User } from "@/lib/api";
import { errorText } from "@/lib/api";
import type { DocumentsState, UploadItem } from "@/lib/use-documents";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

const iconButton = `flex size-8 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 ${focusRing}`;

export function Sidebar({
  user,
  documents,
  open,
  onClose,
  onLogout,
}: {
  user: User;
  documents: DocumentsState;
  open: boolean;
  onClose: () => void;
  onLogout: () => void;
}) {
  const count = documents.documents?.length ?? 0;

  return (
    <aside
      id="documents-sidebar"
      aria-label="Documents"
      className={`fixed inset-y-0 left-0 z-40 flex w-80 max-w-[85vw] flex-col border-r border-zinc-200 bg-zinc-50 transition-[translate,visibility] duration-200 md:visible md:static md:z-auto md:translate-x-0 dark:border-zinc-800 dark:bg-zinc-900 ${
        open ? "visible translate-x-0" : "invisible -translate-x-full"
      }`}
    >
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <Brand />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close documents panel"
          className={`${iconButton} md:hidden`}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>

      <div className="px-4 pt-2">
        <DropZone onFiles={documents.upload} />
      </div>

      <div className="flex items-center justify-between px-4 pt-6 pb-2">
        <h2 className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
          Your documents
        </h2>
        {documents.documents && (
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {count}
          </span>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {documents.uploads.length > 0 && (
          <ul className="mb-1 space-y-1">
            {documents.uploads.map((item) => (
              <UploadRow
                key={item.id}
                item={item}
                onDismiss={() => documents.dismissUpload(item.id)}
              />
            ))}
          </ul>
        )}

        {documents.loadError ? (
          <div className="space-y-3 px-2 pt-1">
            <Alert>{documents.loadError}</Alert>
            <SecondaryButton onClick={documents.reload}>
              Try again
            </SecondaryButton>
          </div>
        ) : documents.documents === null ? (
          <ListSkeleton />
        ) : count === 0 && documents.uploads.length === 0 ? (
          <p className="px-2 pt-1 text-sm text-zinc-500 dark:text-zinc-400">
            No documents yet. Upload a file to start asking questions about it.
          </p>
        ) : (
          <ul className="space-y-1">
            {documents.documents.map((document) => (
              <DocumentRow
                key={document.id}
                document={document}
                onDelete={() => documents.remove(document.id)}
              />
            ))}
          </ul>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-3 border-t border-zinc-200 p-3 dark:border-zinc-800">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-semibold text-white"
        >
          {initials(user.full_name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.full_name}</p>
          <p
            className="truncate text-xs text-zinc-500 dark:text-zinc-400"
            title={user.email}
          >
            {user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          aria-label="Sign out"
          title="Sign out"
          className={iconButton}
        >
          <LogOut aria-hidden="true" className="size-4" />
        </button>
      </div>
    </aside>
  );
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map((word) => word[0]?.toUpperCase() ?? "").join("") || "?";
}

function DropZone({ onFiles }: { onFiles: (files: File[]) => void }) {
  const [dragging, setDragging] = useState(false);

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const files = Array.from(event.dataTransfer.files);
        if (files.length > 0) onFiles(files);
      }}
      className={`rounded-xl border border-dashed p-4 text-center transition-colors ${
        dragging
          ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40"
          : "border-zinc-300 dark:border-zinc-700"
      }`}
    >
      <UploadButton
        onFiles={onFiles}
        className={`inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 text-sm font-medium text-white transition-colors hover:bg-indigo-500 ${focusRing}`}
      >
        <Upload aria-hidden="true" className="size-4" />
        Upload documents
      </UploadButton>
      <p className="mt-2.5 text-xs text-zinc-500 dark:text-zinc-400">
        or drop files here · PDF, DOCX or TXT, up to 10 MB
      </p>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div role="status" className="space-y-1">
      <span className="sr-only">Loading documents</span>
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-3 px-2 py-2">
          <div className="size-9 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-3/4 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-2.5 w-1/2 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

function FileBadge({ type }: { type: string }) {
  return (
    <span className="relative flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-zinc-500 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700">
      <FileText aria-hidden="true" className="size-4" />
      <span className="absolute -right-1 -bottom-1 rounded bg-zinc-700 px-1 text-[9px] leading-4 font-semibold text-white uppercase dark:bg-zinc-600">
        {type}
      </span>
    </span>
  );
}

function UploadRow({
  item,
  onDismiss,
}: {
  item: UploadItem;
  onDismiss: () => void;
}) {
  const failed = item.status === "error";

  return (
    <li className="flex items-center gap-3 rounded-lg px-2 py-2">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-zinc-500 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:ring-zinc-700">
        {failed ? (
          <X aria-hidden="true" className="size-4 text-red-500" />
        ) : (
          <Spinner />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={item.name}>
          {item.name}
        </p>
        {failed ? (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {item.error}
          </p>
        ) : (
          <p role="status" className="text-xs text-zinc-500 dark:text-zinc-400">
            Reading and indexing…
          </p>
        )}
      </div>
      {failed && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={`Dismiss failed upload of ${item.name}`}
          className={iconButton}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      )}
    </li>
  );
}

function DocumentRow({
  document,
  onDelete,
}: {
  document: DocumentItem;
  onDelete: () => Promise<void>;
}) {
  const [mode, setMode] = useState<"idle" | "confirm" | "deleting">("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setMode("deleting");
    setError(null);
    try {
      await onDelete();
    } catch (deleteError) {
      setError(errorText(deleteError));
      setMode("idle");
    }
  }

  const passages = `${document.chunk_count} ${
    document.chunk_count === 1 ? "passage" : "passages"
  }`;

  return (
    <li className="rounded-lg px-2 py-2 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60">
      <div className="flex items-center gap-3">
        <FileBadge type={document.file_type} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" title={document.filename}>
            {document.filename}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {passages} · {dateFormat.format(new Date(document.created_at))}
          </p>
        </div>
        {mode === "idle" && (
          <button
            type="button"
            onClick={() => setMode("confirm")}
            aria-label={`Delete ${document.filename}`}
            title="Delete"
            className={iconButton}
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </button>
        )}
        {mode === "deleting" && (
          <span role="status" className="flex size-8 items-center justify-center">
            <Spinner />
            <span className="sr-only">Deleting</span>
          </span>
        )}
      </div>

      {mode === "confirm" && (
        <div className="mt-2 flex items-center justify-between gap-2 pl-12">
          <p className="text-xs text-zinc-600 dark:text-zinc-300">
            Delete this document?
          </p>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setMode("idle")}
              className={`h-7 rounded-md px-2 text-xs font-medium hover:bg-zinc-200 dark:hover:bg-zinc-700 ${focusRing}`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              autoFocus
              className={`h-7 rounded-md bg-red-600 px-2 text-xs font-medium text-white hover:bg-red-500 ${focusRing}`}
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-1 pl-12 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </li>
  );
}
