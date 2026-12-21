"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import * as api from "@/lib/api";
import { createId } from "@/lib/id";

export type UserMessage = {
  id: string;
  role: "user";
  content: string;
};

export type AssistantMessage = {
  id: string;
  role: "assistant";
  /** The question this message answers, kept so it can be asked again. */
  question: string;
  content: string;
  sources: api.Source[];
  phase: "searching" | "generating" | "streaming" | "done" | "stopped" | "error";
  error?: string;
};

export type ChatMessage = UserMessage | AssistantMessage;

// Mirrors the limits the API applies to conversation history.
const HISTORY_MESSAGES = 6;
const HISTORY_MESSAGE_CHARS = 20000;

function buildHistory(messages: ChatMessage[]): api.HistoryMessage[] {
  const history: api.HistoryMessage[] = [];

  // Only completed exchanges: failed or stopped answers would mislead the model.
  for (const message of messages) {
    if (
      message.role === "assistant" &&
      message.phase === "done" &&
      message.content
    ) {
      history.push(
        { role: "user", content: message.question },
        {
          role: "assistant",
          content: message.content.slice(0, HISTORY_MESSAGE_CHARS),
        },
      );
    }
  }

  return history.slice(-HISTORY_MESSAGES);
}

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);

  // The latest messages, readable from async callbacks between renders.
  const messagesRef = useRef<ChatMessage[]>([]);
  const controllerRef = useRef<AbortController | null>(null);

  const commit = useCallback(
    (update: (current: ChatMessage[]) => ChatMessage[]) => {
      messagesRef.current = update(messagesRef.current);
      setMessages(messagesRef.current);
    },
    [],
  );

  const ask = useCallback(
    async (rawQuestion: string) => {
      const question = rawQuestion.trim();
      if (!question || controllerRef.current) return;

      const history = buildHistory(messagesRef.current);
      const answerId = createId();

      commit((current) => [
        ...current,
        { id: createId(), role: "user", content: question },
        {
          id: answerId,
          role: "assistant",
          question,
          content: "",
          sources: [],
          phase: "searching",
        },
      ]);

      const patch = (
        change: (answer: AssistantMessage) => Partial<AssistantMessage>,
      ) =>
        commit((current) =>
          current.map((message) =>
            message.id === answerId && message.role === "assistant"
              ? { ...message, ...change(message) }
              : message,
          ),
        );

      const controller = new AbortController();
      controllerRef.current = controller;
      setBusy(true);

      try {
        const events = api.streamAnswer(question, history, controller.signal);

        for await (const event of events) {
          if (event.type === "sources") {
            patch(() => ({ sources: event.sources, phase: "generating" }));
          } else if (event.type === "token") {
            patch((answer) => ({
              content: answer.content + event.text,
              phase: "streaming",
            }));
          } else if (event.type === "done") {
            patch(() => ({ phase: "done" }));
          } else {
            patch(() => ({ phase: "error", error: event.detail }));
          }
        }
      } catch (error) {
        if (api.isAbortError(error)) {
          patch(() => ({ phase: "stopped" }));
        } else {
          patch(() => ({ phase: "error", error: api.errorText(error) }));
        }
      } finally {
        // A newer request may already own the controller (after "New chat").
        if (controllerRef.current === controller) {
          controllerRef.current = null;
          setBusy(false);
        }
      }
    },
    [commit],
  );

  const stop = useCallback(() => {
    controllerRef.current?.abort();
  }, []);

  const retry = useCallback(
    (answerId: string) => {
      const index = messagesRef.current.findIndex(({ id }) => id === answerId);
      const answer = messagesRef.current[index];

      if (!answer || answer.role !== "assistant" || controllerRef.current) {
        return;
      }

      // Drop the failed answer and its question; asking again re-adds both.
      commit((current) =>
        current.filter(
          (_, position) => position !== index && position !== index - 1,
        ),
      );

      void ask(answer.question);
    },
    [ask, commit],
  );

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setBusy(false);
    commit(() => []);
  }, [commit]);

  // Stop streaming if the workspace goes away (sign-out, navigation).
  useEffect(() => stop, [stop]);

  return { messages, busy, ask, stop, retry, reset };
}

export type ChatState = ReturnType<typeof useChat>;
