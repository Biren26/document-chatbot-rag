"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, FileUp, MessagesSquare, Square } from "lucide-react";

import { AssistantBubble, UserBubble } from "@/components/message";
import { UploadButton } from "@/components/upload-button";
import { focusRing } from "@/components/ui";
import type { DocumentItem } from "@/lib/api";
import type { ChatState } from "@/lib/use-chat";

const MAX_QUESTION_LENGTH = 5000;

export function ChatPanel({
  chat,
  documents,
  onUpload,
}: {
  chat: ChatState;
  documents: DocumentItem[] | null;
  onUpload: (files: File[]) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // Follow new text only while the reader is already at the bottom.
  const followRef = useRef(true);

  useEffect(() => {
    const element = scrollRef.current;
    if (element && followRef.current) element.scrollTop = element.scrollHeight;
  }, [chat.messages]);

  function handleScroll() {
    const element = scrollRef.current;
    if (!element) return;
    followRef.current =
      element.scrollHeight - element.scrollTop - element.clientHeight < 80;
  }

  function ask(question: string) {
    followRef.current = true;
    void chat.ask(question);
  }

  const hasNoDocuments = documents !== null && documents.length === 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {chat.messages.length === 0 ? (
          <EmptyState documents={documents} onAsk={ask} onUpload={onUpload} />
        ) : (
          <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 md:px-6">
            {chat.messages.map((message) =>
              message.role === "user" ? (
                <UserBubble key={message.id} message={message} />
              ) : (
                <AssistantBubble
                  key={message.id}
                  message={message}
                  onRetry={chat.retry}
                  canRetry={!chat.busy}
                />
              ),
            )}
          </div>
        )}
      </div>

      <Composer
        busy={chat.busy}
        disabled={hasNoDocuments}
        onAsk={ask}
        onStop={chat.stop}
      />
    </div>
  );
}

function suggestionsFor(documents: DocumentItem[]): string[] {
  const name = documents[0].filename
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();

  return [
    `What are the main topics covered in "${name}"?`,
    `Summarise the key points of "${name}".`,
  ];
}

function EmptyState({
  documents,
  onAsk,
  onUpload,
}: {
  documents: DocumentItem[] | null;
  onAsk: (question: string) => void;
  onUpload: (files: File[]) => void;
}) {
  const hasDocuments = documents !== null && documents.length > 0;

  return (
    <div className="flex min-h-full flex-col items-center justify-center px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
        <MessagesSquare aria-hidden="true" className="size-6" />
      </span>

      {documents !== null && !hasDocuments ? (
        <>
          <h2 className="mt-5 text-xl font-semibold">
            Upload a document to get started
          </h2>
          <p className="mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
            Add a PDF, Word or text file. Once it is indexed you can ask
            questions and get answers that cite the passages they came from.
          </p>
          <UploadButton
            onFiles={onUpload}
            className={`mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white transition-colors hover:bg-indigo-500 ${focusRing}`}
          >
            <FileUp aria-hidden="true" className="size-4" />
            Upload documents
          </UploadButton>
        </>
      ) : (
        <>
          <h2 className="mt-5 text-xl font-semibold">Ask about your documents</h2>
          <p className="mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
            Answers are based only on what you have uploaded, with the source
            passages listed under each one.
          </p>
          {hasDocuments && (
            <ul className="mt-6 flex w-full max-w-xl flex-col gap-2">
              {suggestionsFor(documents).map((suggestion) => (
                <li key={suggestion}>
                  <button
                    type="button"
                    onClick={() => onAsk(suggestion)}
                    className={`w-full rounded-xl border border-zinc-200 px-4 py-3 text-left text-sm transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-900 ${focusRing}`}
                  >
                    {suggestion}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function Composer({
  busy,
  disabled,
  onAsk,
  onStop,
}: {
  busy: boolean;
  disabled: boolean;
  onAsk: (question: string) => void;
  onStop: () => void;
}) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Grow with the text, up to the max height set in the class list.
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [value]);

  const canSend = !busy && !disabled && value.trim().length > 0;

  function submit() {
    if (!canSend) return;
    onAsk(value);
    setValue("");
  }

  return (
    <div className="shrink-0 px-4 pb-4 md:px-6">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-2xl border border-zinc-300 bg-white p-2 shadow-sm focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-900"
      >
        <label htmlFor="question" className="sr-only">
          Your question
        </label>
        <textarea
          id="question"
          ref={textareaRef}
          rows={1}
          value={value}
          maxLength={MAX_QUESTION_LENGTH}
          disabled={disabled}
          placeholder={
            disabled
              ? "Upload a document to start asking questions"
              : "Ask a question about your documents…"
          }
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              submit();
            }
          }}
          className="max-h-48 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm leading-6 outline-none placeholder:text-zinc-400 disabled:cursor-not-allowed dark:placeholder:text-zinc-500"
        />

        {busy ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop generating"
            title="Stop generating"
            className={`flex size-9 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 ${focusRing}`}
          >
            <Square aria-hidden="true" className="size-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send question"
            title="Send"
            className={`flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-600 ${focusRing}`}
          >
            <ArrowUp aria-hidden="true" className="size-4" />
          </button>
        )}
      </form>

      <p className="mx-auto mt-2 max-w-3xl text-center text-xs text-zinc-500 dark:text-zinc-400">
        Enter to send, Shift + Enter for a new line. Check the cited sources
        before relying on an answer.
      </p>
    </div>
  );
}
