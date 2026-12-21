"use client";

import { useCallback, useEffect, useState } from "react";

import * as api from "@/lib/api";
import { createId } from "@/lib/id";

export const ACCEPTED_EXTENSIONS = ["pdf", "docx", "txt"];
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

export type UploadItem = {
  id: string;
  name: string;
  status: "uploading" | "error";
  error?: string;
};

function validate(file: File): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (!file.name.includes(".") || !ACCEPTED_EXTENSIONS.includes(extension)) {
    return "Only PDF, DOCX and TXT files are supported";
  }
  if (file.size === 0) return "This file is empty";
  if (file.size > MAX_FILE_SIZE) return "This file is larger than 10 MB";
  return null;
}

export function useDocuments() {
  // null while the list has not loaded yet
  const [documents, setDocuments] = useState<api.DocumentItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    api
      .listDocuments(controller.signal)
      .then((items) => {
        setDocuments(items);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!api.isAbortError(error)) setLoadError(api.errorText(error));
      });

    return () => controller.abort();
  }, [reloadKey]);

  const reload = useCallback(() => {
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }, []);

  const upload = useCallback(async (files: File[]) => {
    const items = files.map((file) => ({
      id: createId(),
      file,
      problem: validate(file),
    }));

    setUploads((current) => [
      ...items.map(
        ({ id, file, problem }): UploadItem => ({
          id,
          name: file.name,
          status: problem ? "error" : "uploading",
          error: problem ?? undefined,
        }),
      ),
      ...current,
    ]);

    // One at a time: the server embeds each file on the CPU.
    for (const item of items) {
      if (item.problem) continue;

      try {
        const document = await api.uploadDocument(item.file);
        setDocuments((current) => (current ? [document, ...current] : current));
        setUploads((current) => current.filter(({ id }) => id !== item.id));
      } catch (error) {
        setUploads((current) =>
          current.map((entry) =>
            entry.id === item.id
              ? { ...entry, status: "error", error: api.errorText(error) }
              : entry,
          ),
        );
      }
    }
  }, []);

  const dismissUpload = useCallback((id: string) => {
    setUploads((current) => current.filter((entry) => entry.id !== id));
  }, []);

  const remove = useCallback(async (id: string) => {
    try {
      await api.deleteDocument(id);
    } catch (error) {
      // Already gone on the server counts as deleted.
      if (!(error instanceof api.ApiError && error.status === 404)) throw error;
    }

    setDocuments(
      (current) => current?.filter((document) => document.id !== id) ?? current,
    );
  }, []);

  return {
    documents,
    loadError,
    uploads,
    reload,
    upload,
    dismissUpload,
    remove,
  };
}

export type DocumentsState = ReturnType<typeof useDocuments>;
