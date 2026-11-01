"use client";
import { BookOpen, FileText } from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import { useSource } from "@/hooks/use-sources";
import { validWebUrl } from "@/lib/source-validation";
import { useQueryClient } from "@tanstack/react-query";
import { sourceKey } from "@/lib/api/types";
import { useSession } from "../auth/session-provider";
import { Busy, Empty, ErrorNotice } from "../shared";
import { ConfirmDelete } from "../confirm-delete";
import { SourceStatus } from "./source-status";
export function SourceReader({
  workspaceId,
  sourceId,
  onDeleted,
}: {
  workspaceId: string;
  sourceId: string | null;
  onDeleted: () => void;
}) {
  const query = useSource(workspaceId, sourceId);
  const { user } = useSession();
  const client = useQueryClient();
  if (!sourceId)
    return (
      <div className="flex min-h-[60svh] items-center">
        <Empty
          title="A little space to think"
          detail="Select a source to start reading, or add something new to your workspace."
        >
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <BookOpen size={14} />
            Your reading, all together.
          </div>
        </Empty>
      </div>
    );
  if (query.isPending) return <Busy label="Opening source…" />;
  if (query.error)
    return (
      <div className="p-6">
        {query.error instanceof ApiError && query.error.status === 404 ? (
          <Empty
            title="Source unavailable"
            detail="This source may have been removed."
          >
            <button className="text-sm underline" onClick={onDeleted}>
              Back to sources
            </button>
          </Empty>
        ) : (
          <ErrorNotice error={query.error} retry={() => void query.refetch()} />
        )}
      </div>
    );
  const source = query.data;
  return (
    <article className="mx-auto w-full max-w-4xl px-6 py-10 md:px-12 md:py-14">
      <div className="mb-5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <FileText size={14} />
        <span>{source.type}</span>
        <span>·</span>
        <span aria-live="polite">
          <SourceStatus status={source.status} />
        </span>
      </div>
      <h2 className="break-words text-3xl leading-tight font-medium tracking-tight md:text-4xl">
        {source.title}
      </h2>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b pb-6">
        {source.url && validWebUrl(source.url) ? (
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="max-w-full truncate text-sm text-primary underline underline-offset-4"
          >
            Open original source ↗
          </a>
        ) : (
          <span className="text-xs text-muted-foreground">
            Added {new Date(source.createdAt).toLocaleDateString("en-IN")}
          </span>
        )}
        <ConfirmDelete
          label="Delete source"
          description="This removes the source from this workspace."
          action={() =>
            api(
              `/api/workspaces/${encodeURIComponent(workspaceId)}/sources/${encodeURIComponent(source.id)}`,
              { method: "DELETE" },
            )
          }
          onSuccess={onDeleted}
          onSettled={() =>
            client.invalidateQueries({
              queryKey: sourceKey(user.id, workspaceId),
            })
          }
        />
      </div>
      {source.status === "FAILED" && (
        <div
          role="status"
          className="mt-6 rounded-xl bg-destructive/5 p-4 text-sm"
        >
          <p className="font-medium">Processing failed</p>
          <p className="mt-1 text-muted-foreground">
            {typeof source.metadata?.processingError === "string"
              ? source.metadata.processingError
              : "This source could not be indexed. You can still read available content or delete it."}
          </p>
          <p className="mt-2 text-muted-foreground">Check the source content or link, then remove and add it again to retry processing.</p>
        </div>
      )}
      {(source.status === "PENDING" || source.status === "PROCESSING") && (
        <p role="status" className="mt-6 text-sm text-muted-foreground">
          Your source is saved. Indexing is{" "}
          {source.status === "PENDING" ? "pending" : "in progress"}.
        </p>
      )}
      {source.status === "READY" && <p role="status" className="mt-6 text-sm text-muted-foreground">Ready to use in chat and learning tools.</p>}
      {source.content?.trim() ? (
        <div
          data-testid="source-content"
          className="mt-8 whitespace-pre-wrap break-words text-[15px] leading-8 [overflow-wrap:anywhere]"
        >
          {source.content}
        </div>
      ) : (
        <Empty
          title="No readable content yet"
          detail="Extracted content will appear here when it becomes available."
        />
      )}
    </article>
  );
}
