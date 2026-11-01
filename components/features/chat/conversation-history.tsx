"use client";
import { useState } from "react";
import { MessageCircle, Pencil, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { privateKey } from "@/lib/api/types";
import { useSession } from "../auth/session-provider";

type Conversation = { id: string; title: string | null; updatedAt: string };

export function ConversationHistory({
  workspaceId,
  selected,
  onSelect,
}: {
  workspaceId: string;
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const { user } = useSession();
  const client = useQueryClient();
  const [renaming, setRenaming] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const key = [...privateKey(user.id), "conversations", workspaceId];
  const base = `/api/workspaces/${encodeURIComponent(workspaceId)}/conversations`;
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api<Conversation[]>(base, { signal }),
  });
  const rename = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      api(`${base}/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ title }),
      }),
    onSuccess: async () => {
      setRenaming(null);
      await client.invalidateQueries({ queryKey: key });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      api(`${base}/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: async (_, id) => {
      if (selected === id) onSelect(null);
      await client.invalidateQueries({ queryKey: key });
    },
  });
  const active = selected ?? query.data?.[0]?.id;
  return (
    <section aria-label="Conversation history" className="border-b px-5 py-4">
      <h2 className="text-sm font-semibold">Conversation history</h2>
      {query.isPending ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Loading conversations…
        </p>
      ) : query.error ? (
        <button
          className="mt-3 text-xs underline"
          onClick={() => void query.refetch()}
        >
          Could not load conversations. Try again
        </button>
      ) : !query.data?.length ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Your conversations will appear here.
        </p>
      ) : (
        <ul className="subtle-scrollbar mt-3 max-h-48 overflow-y-auto border-y">
          {query.data.map((conversation) => (
            <li
              key={conversation.id}
              className="flex flex-wrap items-center gap-1 border-b py-2 text-xs last:border-b-0"
            >
              {renaming === conversation.id ? (
                <form
                  className="flex min-w-0 flex-1 gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (title.trim())
                      rename.mutate({
                        id: conversation.id,
                        title: title.trim(),
                      });
                  }}
                >
                  <input
                    aria-label="Conversation title"
                    className="native-field min-w-0 flex-1"
                    maxLength={120}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                  />
                  <button disabled={rename.isPending}>Save</button>
                  <button type="button" onClick={() => setRenaming(null)}>
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    aria-current={
                      active === conversation.id ? "true" : undefined
                    }
                    className={`flex min-w-0 flex-1 items-center gap-2 py-1 text-left ${active === conversation.id ? "font-semibold text-primary" : "text-muted-foreground"}`}
                    onClick={() => onSelect(conversation.id)}
                  >
                    <MessageCircle size={15} className="shrink-0" />
                    <span className="truncate">
                      {conversation.title || "New conversation"}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Rename ${conversation.title || "conversation"}`}
                    title="Rename conversation"
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    onClick={() => {
                      setTitle(conversation.title || "");
                      setRenaming(conversation.id);
                    }}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${conversation.title || "conversation"}`}
                    title="Delete conversation"
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                    disabled={remove.isPending}
                    onClick={() => {
                      if (
                        window.confirm(
                          "Delete this conversation and its messages?",
                        )
                      )
                        remove.mutate(conversation.id);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {(rename.error || remove.error) && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          Could not update conversation. Please try again.
        </p>
      )}
    </section>
  );
}
