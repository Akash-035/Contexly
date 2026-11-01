"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { ArrowUp, BookOpen, MessageCircle, Plus, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api, API_URL, SESSION_EXPIRED_EVENT } from "@/lib/api/client";
import { privateKey } from "@/lib/api/types";
import { useSession } from "../auth/session-provider";
import { Busy, ErrorNotice } from "../shared";

type Conversation = { id: string; title: string | null; updatedAt: string };
type Citation = {
  sourceId: string;
  sourceTitle: string;
  page?: number;
  excerpt?: string;
};
type StoredMessage = {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  citations: Citation[] | null;
};

export function WorkspaceChat({
  workspaceId,
  onOpenSource,
  selected,
  onSelect,
}: {
  workspaceId: string;
  onOpenSource: (id: string) => void;
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const { user } = useSession();
  const client = useQueryClient();
  const base = `/api/workspaces/${encodeURIComponent(workspaceId)}`;
  const key = [...privateKey(user.id), "conversations", workspaceId];
  const conversations = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      api<Conversation[]>(`${base}/conversations`, { signal }),
  });
  const create = useMutation({
    mutationFn: () =>
      api<Conversation>(`${base}/conversations`, {
        method: "POST",
        body: "{}",
      }),
    onSuccess: async (conversation) => {
      onSelect(conversation.id);
      await client.invalidateQueries({ queryKey: key });
    },
  });
  const activeId = selected ?? conversations.data?.[0]?.id ?? null;
  return (
    <section
      className="flex h-full min-h-0 flex-col"
      aria-label="Workspace chat"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 md:px-8">
        <div>
          <h2 className="flex items-center gap-2 font-medium">
            <MessageCircle size={17} className="text-primary" />
            Chat with your sources
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Answers use the ready sources in this workspace.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            disabled={create.isPending}
            onClick={() => create.mutate()}
          >
            <Plus />
            New chat
          </Button>
        </div>
      </div>

      {conversations.isPending ? (
        <Busy label="Loading conversations…" />
      ) : conversations.error ? (
        <div className="p-5">
          <ErrorNotice
            error={conversations.error}
            retry={() => void conversations.refetch()}
          />
        </div>
      ) : create.error ? (
        <div className="p-5">
          <ErrorNotice error={create.error} retry={() => create.mutate()} />
        </div>
      ) : activeId ? (
        <ConversationLoader
          key={activeId}
          workspaceId={workspaceId}
          conversationId={activeId}
          onOpenSource={onOpenSource}
          onChanged={() => void client.invalidateQueries({ queryKey: key })}
        />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <span className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <BookOpen size={25} />
          </span>
          <h3 className="text-2xl font-medium tracking-tight">
            Your sources, in conversation.
          </h3>
          <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
            Ask a question, explore an idea, or get help understanding what
            you’ve added.
          </p>
          <Button
            className="mt-7"
            size="lg"
            disabled={create.isPending}
            onClick={() => create.mutate()}
          >
            <Plus />
            Start a chat
          </Button>
        </div>
      )}
    </section>
  );
}

function ConversationLoader({
  workspaceId,
  conversationId,
  onOpenSource,
  onChanged,
}: {
  workspaceId: string;
  conversationId: string;
  onOpenSource: (id: string) => void;
  onChanged: () => void;
}) {
  const { user } = useSession();
  const path = `/api/workspaces/${encodeURIComponent(workspaceId)}/conversations/${encodeURIComponent(conversationId)}/messages`;
  const query = useQuery({
    queryKey: [...privateKey(user.id), "messages", workspaceId, conversationId],
    queryFn: ({ signal }) => api<StoredMessage[]>(path, { signal }),
  });
  if (query.isPending) return <Busy label="Loading conversation…" />;
  if (query.error)
    return (
      <div className="p-5">
        <ErrorNotice error={query.error} retry={() => void query.refetch()} />
      </div>
    );
  return (
    <ConversationView
      workspaceId={workspaceId}
      conversationId={conversationId}
      stored={query.data}
      refresh={() => void query.refetch()}
      onChanged={onChanged}
      onOpenSource={onOpenSource}
    />
  );
}

function ConversationView({
  workspaceId,
  conversationId,
  stored,
  refresh,
  onChanged,
  onOpenSource,
}: {
  workspaceId: string;
  conversationId: string;
  stored: StoredMessage[];
  refresh: () => void;
  onChanged: () => void;
  onOpenSource: (id: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [liveCitations, setLiveCitations] = useState<Citation[]>([]);
  const messageList = useRef<HTMLDivElement>(null);
  const [initial] = useState<UIMessage[]>(() =>
    stored.map((message) => ({
      id: message.id,
      role: message.role === "USER" ? "user" : "assistant",
      parts: [{ type: "text", text: message.content }],
    })),
  );
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: `${API_URL}/api/workspaces/${encodeURIComponent(workspaceId)}/chat`,
        credentials: "include",
        prepareSendMessagesRequest: ({ messages }) => ({
          body: {
            conversationId,
            messages: messages
              .slice(-1)
              .map((message) => ({
                id: message.id,
                role: message.role,
                parts: message.parts.filter((part) => part.type === "text"),
              })),
          },
        }),
        fetch: async (input, init) => {
          const response = await fetch(input, init);
          if (response.status === 401)
            window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
          if (!response.ok) {
            let message = `Could not send message (${response.status}).`;
            try {
              const body = await response.clone().json();
              if (typeof body.error === "string") message = body.error;
            } catch {
              /* use fallback */
            }
            throw new Error(message);
          }
          return response;
        },
      }),
    [workspaceId, conversationId],
  );
  const { messages, sendMessage, status, error, stop, clearError } = useChat({
    id: conversationId,
    messages: initial,
    transport,
    onData: (part) => {
      if (part.type === "data-citations" && Array.isArray(part.data))
        setLiveCitations(part.data as Citation[]);
    },
    onFinish: () => {
      refresh();
      onChanged();
    },
  });
  const busy = status === "submitted" || status === "streaming";
  useEffect(() => {
    const container = messageList.current;
    if (container) container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [messages, status]);
  const latestAssistant = messages.findLastIndex(
    (message) => message.role === "assistant",
  );
  function submit(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    clearError();
    setLiveCitations([]);
    setDraft("");
    void sendMessage({ text });
  }
  return (
    <>
      <div
        ref={messageList}
        className="subtle-scrollbar relative min-h-0 flex-1 overflow-y-auto px-5 py-8 md:px-8"
        aria-live="polite"
      >
        {!messages.length && (
          <div className="mx-auto mt-12 max-w-xl">
            <p className="text-xs font-medium uppercase tracking-[.18em] text-primary">
              A place to think
            </p>
            <h3 className="mt-4 text-3xl font-medium tracking-tight">
              What would you like to understand?
            </h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Ask about any source marked Ready in this workspace.
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              {["Summarize my sources", "What are the key ideas?"].map(
                (suggestion) => (
                  <button
                    type="button"
                    key={suggestion}
                    onClick={() => setDraft(suggestion)}
                    className="rounded-xl border px-4 py-3 text-left text-sm transition-colors hover:bg-muted"
                  >
                    {suggestion}
                  </button>
                ),
              )}
            </div>
          </div>
        )}
        <div className="mx-auto max-w-3xl space-y-7">
          {messages.map((message, index) => {
            const content = message.parts
              .filter((part) => part.type === "text")
              .map((part) => part.text)
              .join("");
            const assistantIndex =
              messages
                .slice(0, index + 1)
                .filter((item) => item.role === "assistant").length - 1;
            const saved = stored.filter((item) => item.role === "ASSISTANT")[
              assistantIndex
            ];
            const citations =
              (saved?.content === content ? saved.citations : null) ??
              (index === latestAssistant ? liveCitations : []);
            if (!content) return null;
            return (
              <article
                key={message.id}
                className={
                  message.role === "user"
                    ? "ml-auto max-w-[85%] rounded-2xl bg-muted px-5 py-4"
                    : "max-w-full"
                }
              >
                <p className="mb-2 text-xs font-semibold text-muted-foreground">
                  {message.role === "user" ? "You" : "Contextly"}
                </p>
                <div className="whitespace-pre-wrap break-words text-sm leading-7">
                  {content}
                </div>
                {message.role === "assistant" && <button type="button" className="mt-2 text-xs text-muted-foreground underline" onClick={() => { void navigator.clipboard.writeText(content).then(() => setCopyStatus("Answer copied"), () => setCopyStatus("Could not copy answer")); }}>Copy answer</button>}
                {message.role === "assistant" && !!citations?.length && (
                  <div
                    className="mt-4 flex flex-wrap gap-2"
                    aria-label="Sources used"
                  >
                    {citations.map((citation, i) => (
                      <button
                        key={`${citation.sourceId}-${i}`}
                        onClick={() => onOpenSource(citation.sourceId)}
                        className="rounded-lg border px-3 py-1.5 text-left text-xs text-primary hover:bg-muted"
                        title={citation.excerpt}
                      >
                        [{i + 1}] {citation.sourceTitle}
                        {citation.page ? ` · p. ${citation.page}` : ""}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
          {status === "submitted" && (
            <p className="text-sm text-muted-foreground" role="status">
              Looking through your sources…
            </p>
          )}
          <span className="sr-only" role="status">{copyStatus}</span>
        </div>
      </div>
      <div className="mx-auto w-full max-w-3xl px-5 pb-6 md:px-8">
        {error && (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm"
          >
            {error.message || "Something went wrong. Please try again."}
          </div>
        )}
        <form
          onSubmit={submit}
          className="flex items-center gap-3 rounded-2xl border bg-background p-3 shadow-sm"
        >
          <Textarea
            aria-label="Message"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Ask a question about your sources…"
            rows={1}
            maxLength={20000}
            className="subtle-scrollbar field-sizing-content min-h-11 max-h-36 flex-1 resize-none overflow-y-auto border-0 bg-transparent px-2.5 py-2.5 leading-6 shadow-none focus-visible:ring-0"
          />
          {busy ? (
            <Button
              type="button"
              size="icon-lg"
              onClick={() => void stop()}
              aria-label="Stop generating"
            >
              <Square size={16} />
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon-lg"
              disabled={!draft.trim()}
              aria-label="Send message"
            >
              <ArrowUp size={18} />
            </Button>
          )}
        </form>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Contextly can make mistakes. Check answers against your sources.
        </p>
      </div>
    </>
  );
}
