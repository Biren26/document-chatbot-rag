export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api/v1"
).replace(/\/+$/, "");

export type User = {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
};

export type AuthResult = {
  access_token: string;
  token_type: string;
  user: User;
};

export type DocumentItem = {
  id: string;
  filename: string;
  file_type: string;
  created_at: string;
  chunk_count: number;
};

export type Source = {
  index: number;
  document_id: string;
  filename: string;
  chunk_index: number;
  content: string;
  similarity: number;
};

export type HistoryMessage = {
  role: "user" | "assistant";
  content: string;
};

export type StreamEvent =
  | { type: "sources"; sources: Source[] }
  | { type: "token"; text: string }
  | { type: "done" }
  | { type: "error"; detail: string };

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

export function errorText(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "Something went wrong. Please try again.";
}

const TOKEN_KEY = "docchat.token";

export const tokenStore = {
  get(): string | null {
    try {
      return window.localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token: string) {
    try {
      window.localStorage.setItem(TOKEN_KEY, token);
    } catch {
      // Storage can be unavailable (private mode); the session then lasts
      // until the page is reloaded.
    }
  },
  clear() {
    try {
      window.localStorage.removeItem(TOKEN_KEY);
    } catch {}
  },
};

let unauthorizedHandler: (() => void) | null = null;

/** Called when the API rejects the stored token, so the app can sign out. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

type ValidationItem = { msg?: string; loc?: (string | number)[] };

function fieldLabel(item: ValidationItem): string {
  const field = item.loc?.[item.loc.length - 1];
  if (typeof field !== "string" || field === "body") return "";
  const words = field.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    const detail = (body as { detail?: unknown } | null)?.detail;

    if (typeof detail === "string" && detail) return detail;

    if (Array.isArray(detail) && detail.length > 0) {
      const item = detail[0] as ValidationItem;
      const label = fieldLabel(item);
      const message = (item.msg ?? "Invalid value").replace(
        /^Value error, /,
        "",
      );
      return label ? `${label}: ${message}` : message;
    }
  } catch {
    // Not JSON; fall through to the generic message.
  }

  if (response.status === 413) return "That file is too large.";
  if (response.status >= 500) {
    return "The server ran into a problem. Please try again.";
  }
  return `The request failed (${response.status}).`;
}

type RequestOptions = {
  method?: string;
  json?: unknown;
  body?: BodyInit;
  signal?: AbortSignal;
  auth?: boolean;
};

async function send(
  path: string,
  options: RequestOptions = {},
): Promise<Response> {
  const headers = new Headers();
  const token = options.auth === false ? null : tokenStore.get();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let body = options.body;
  if (options.json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.json);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body,
      signal: options.signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError(
      0,
      "Can't reach the server. Check that the API is running, then try again.",
    );
  }

  if (!response.ok) {
    const message = await errorMessage(response);
    if (response.status === 401 && token) unauthorizedHandler?.();
    throw new ApiError(response.status, message);
  }

  return response;
}

async function sendJson<T>(path: string, options?: RequestOptions): Promise<T> {
  const response = await send(path, options);
  return (await response.json()) as T;
}

export function register(input: {
  email: string;
  full_name: string;
  password: string;
}): Promise<AuthResult> {
  return sendJson("/auth/register", {
    method: "POST",
    json: input,
    auth: false,
  });
}

export function login(email: string, password: string): Promise<AuthResult> {
  // The API follows the OAuth2 password flow: a form with a "username" field.
  return sendJson("/auth/login", {
    method: "POST",
    body: new URLSearchParams({ username: email, password }),
    auth: false,
  });
}

export function getCurrentUser(): Promise<User> {
  return sendJson("/auth/me");
}

export function listDocuments(signal?: AbortSignal): Promise<DocumentItem[]> {
  return sendJson("/documents", { signal });
}

export function uploadDocument(file: File): Promise<DocumentItem> {
  const body = new FormData();
  body.append("file", file);
  return sendJson("/documents/upload", { method: "POST", body });
}

export async function deleteDocument(id: string): Promise<void> {
  await send(`/documents/${id}`, { method: "DELETE" });
}

function parseEvent(block: string): StreamEvent | null {
  let name = "";
  let data = "";

  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) name = line.slice(6).trim();
    else if (line.startsWith("data:")) data += line.slice(5).trim();
  }

  if (!name) return null;

  let payload: Record<string, unknown> = {};
  try {
    payload = data ? (JSON.parse(data) as Record<string, unknown>) : {};
  } catch {
    return null;
  }

  switch (name) {
    case "sources":
      return { type: "sources", sources: (payload.sources as Source[]) ?? [] };
    case "token":
      return { type: "token", text: String(payload.text ?? "") };
    case "done":
      return { type: "done" };
    case "error":
      return {
        type: "error",
        detail: String(payload.detail ?? "The answer could not be generated."),
      };
    default:
      return null;
  }
}

/** Streams an answer as server-sent events: sources, then text, then done or error. */
export async function* streamAnswer(
  question: string,
  history: HistoryMessage[],
  signal: AbortSignal,
): AsyncGenerator<StreamEvent> {
  const response = await send("/chat/stream", {
    method: "POST",
    json: { question, history },
    signal,
  });

  if (!response.body) {
    throw new ApiError(0, "The server did not send an answer.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const event = parseEvent(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf("\n\n");

        if (!event) continue;
        if (event.type === "done" || event.type === "error") finished = true;
        yield event;
      }
    }
  } finally {
    reader.cancel().catch(() => {});
  }

  if (!finished) {
    throw new ApiError(
      0,
      "The connection was interrupted before the answer finished.",
    );
  }
}
