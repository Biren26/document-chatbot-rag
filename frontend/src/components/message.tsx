"use client";

import { memo, useEffect, useId, useMemo, useRef, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { RotateCcw, Sparkles } from "lucide-react";

import { Alert, SecondaryButton, Spinner, focusRing } from "@/components/ui";
import type { Source } from "@/lib/api";
import type { AssistantMessage, UserMessage } from "@/lib/use-chat";

export function UserBubble({ message }: { message: UserMessage }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] rounded-2xl rounded-br-md bg-indigo-600 px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-white">
        {message.content}
      </p>
    </div>
  );
}

/** Turns citation markers such as [2] into links the renderer makes clickable. */
function linkCitations(content: string, sourceCount: number): string {
  return content.replace(/\[(\d{1,2})\](?!\()/g, (marker, digits: string) => {
    const number = Number(digits);
    return number >= 1 && number <= sourceCount
      ? `[${number}](#source-${number})`
      : marker;
  });
}

const Answer = memo(function Answer({
  content,
  sourceCount,
  onCite,
}: {
  content: string;
  sourceCount: number;
  onCite: (index: number) => void;
}) {
  const components = useMemo<Components>(
    () => ({
      a({ href, children }) {
        const citation = href?.match(/^#source-(\d+)$/);

        if (citation) {
          const index = Number(citation[1]);
          return (
            <button
              type="button"
              onClick={() => onCite(index)}
              aria-label={`Show source ${index}`}
              className={`mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-indigo-100 px-1 align-baseline text-[11px] font-semibold text-indigo-700 hover:bg-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 dark:hover:bg-indigo-900 ${focusRing}`}
            >
              {children}
            </button>
          );
        }

        return (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        );
      },
    }),
    [onCite],
  );

  return (
    <div className="markdown">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {linkCitations(content, sourceCount)}
      </ReactMarkdown>
    </div>
  );
});

export const AssistantBubble = memo(function AssistantBubble({
  message,
  onRetry,
  canRetry,
}: {
  message: AssistantMessage;
  onRetry: (id: string) => void;
  canRetry: boolean;
}) {
  const [openSource, setOpenSource] = useState<number | null>(null);
  const { phase, sources } = message;

  const passages =
    sources.length === 1 ? "1 relevant passage" : `${sources.length} relevant passages`;

  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-indigo-600 dark:bg-zinc-800 dark:text-indigo-400">
        <Sparkles aria-hidden="true" className="size-4" />
      </span>

      <div className="min-w-0 flex-1 space-y-3 pt-1 text-sm">
        {phase === "searching" && (
          <Status>Searching your documents…</Status>
        )}

        {phase === "generating" && (
          <Status>
            {sources.length > 0
              ? `Found ${passages}. Writing an answer…`
              : "Writing an answer…"}
          </Status>
        )}

        {message.content && (
          <Answer
            content={message.content}
            sourceCount={sources.length}
            onCite={setOpenSource}
          />
        )}

        {phase === "error" && (
          <Alert>{message.error ?? "The answer could not be generated."}</Alert>
        )}

        {phase === "stopped" && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            You stopped this answer.
          </p>
        )}

        {(phase === "error" || phase === "stopped") && (
          <SecondaryButton
            onClick={() => onRetry(message.id)}
            disabled={!canRetry}
            className="h-8"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            Try again
          </SecondaryButton>
        )}

        {sources.length > 0 && (
          <Sources
            sources={sources}
            open={openSource}
            onToggle={(index) =>
              setOpenSource((current) => (current === index ? null : index))
            }
          />
        )}
      </div>
    </div>
  );
});

function Status({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="status"
      className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400"
    >
      <Spinner />
      {children}
    </p>
  );
}

function Sources({
  sources,
  open,
  onToggle,
}: {
  sources: Source[];
  open: number | null;
  onToggle: (index: number) => void;
}) {
  const panelId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const active = sources.find((source) => source.index === open);

  // Bring the excerpt into view when a citation above it is clicked.
  useEffect(() => {
    if (open !== null) {
      panelRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [open]);

  return (
    <section aria-label="Sources" className="space-y-2 pt-1">
      <h3 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
        Sources
      </h3>

      <ul className="flex flex-wrap gap-2">
        {sources.map((source) => {
          const selected = source.index === open;

          return (
            <li key={source.index} className="min-w-0">
              <button
                type="button"
                onClick={() => onToggle(source.index)}
                aria-expanded={selected}
                aria-controls={panelId}
                className={`flex h-8 max-w-full items-center gap-2 rounded-lg border px-2 text-xs transition-colors ${focusRing} ${
                  selected
                    ? "border-indigo-400 bg-indigo-50 text-indigo-900 dark:border-indigo-500 dark:bg-indigo-950/50 dark:text-indigo-100"
                    : "border-zinc-200 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                }`}
              >
                <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-indigo-100 px-1 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  {source.index}
                </span>
                <span className="max-w-48 truncate">{source.filename}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <div id={panelId} ref={panelRef}>
        {active && (
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-900">
            <p className="mb-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="font-medium text-zinc-700 dark:text-zinc-200">
                {active.filename}
              </span>{" "}
              · passage {active.chunk_index + 1} ·{" "}
              {Math.round(active.similarity * 100)}% match
            </p>
            <p className="max-h-56 overflow-y-auto text-[13px] leading-relaxed break-words whitespace-pre-wrap">
              {active.content}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
