"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  FileText,
  Globe,
  MoreHorizontal,
  Search,
  Trash2,
  FileVideo,
} from "lucide-react";
import { useSources } from "@/hooks/use-sources";
import { api } from "@/lib/api/client";
import { sourceKey, type Source, type SourceType } from "@/lib/api/types";
import { useSession } from "../auth/session-provider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Busy, ErrorNotice } from "../shared";
import { SourceForm } from "./source-form";
import { SourceStatus } from "./source-status";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";

const sourceTypes: Record<SourceType, string> = {
  TEXT: "Text",
  MARKDOWN: "Markdown",
  PDF: "PDF",
  WEBSITE: "Website",
  YOUTUBE: "YouTube video",
};

export function SourceLibrary({
  workspaceId,
  selectedId,
  onSelect,
  onRemoved,
}: {
  workspaceId: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemoved: (ids: string[]) => void;
}) {
  const [filters, setFilters] = useState({ q: "", type: "", status: "" });
  const [deleteTarget, setDeleteTarget] = useState<Source | null>(null);
  const query = useSources(workspaceId, filters);
  const client = useQueryClient();
  const { user } = useSession();
  const filtered = Object.values(filters).some(Boolean);
  const remove = useMutation({
    mutationFn: (source: Source) =>
      api(
        `/api/workspaces/${encodeURIComponent(workspaceId)}/sources/${encodeURIComponent(source.id)}`,
        { method: "DELETE" },
      ),
    onSuccess: (_, source) => {
      onRemoved([source.id]);
      setDeleteTarget(null);
    },
    onSettled: () =>
      client.invalidateQueries({ queryKey: sourceKey(user.id, workspaceId) }),
  });
  return (
    <div className="flex h-full flex-col">
      <div className="space-y-5 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Sources</h2>
          <span className="text-xs text-muted-foreground">
            {query.data?.length ?? "—"}
          </span>
        </div>
        <SourceForm workspaceId={workspaceId} onCreated={onSelect} />
        <div className="relative">
          <Search
            size={15}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Search sources"
            className="h-10 rounded-xl py-0 pl-9 leading-5"
            placeholder="Search sources…"
            value={filters.q}
            onChange={(event) =>
              setFilters({ ...filters, q: event.target.value })
            }
          />
        </div>
        <div className="flex gap-2">
          <select
            aria-label="Filter source type"
            className="native-field min-w-0 flex-1 text-xs"
            value={filters.type}
            onChange={(event) =>
              setFilters({ ...filters, type: event.target.value })
            }
          >
            <option value="">All types</option>
            {["TEXT", "MARKDOWN", "PDF", "WEBSITE", "YOUTUBE"].map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter source status"
            className="native-field min-w-0 flex-1 text-xs"
            value={filters.status}
            onChange={(event) =>
              setFilters({ ...filters, status: event.target.value })
            }
          >
            <option value="">All statuses</option>
            {["PENDING", "PROCESSING", "READY", "FAILED"].map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="subtle-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-5">
        {query.isPending ? (
          <Busy label="Loading sources…" />
        ) : query.error ? (
          <ErrorNotice error={query.error} retry={() => void query.refetch()} />
        ) : !query.data?.length ? (
          <div className="px-3 py-8 text-sm">
            <p className="font-medium">
              {filtered ? "No matching sources" : "No sources yet"}
            </p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              {filtered
                ? "Try another search or clear your filters."
                : "Add notes, a document, or a link to begin."}
            </p>
            {filtered && (
              <Button
                className="mt-3"
                variant="outline"
                onClick={() => setFilters({ q: "", type: "", status: "" })}
              >
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <ul className="space-y-1">
            {query.data.map((source) => (
              <li
                key={source.id}
                className={`group flex items-start gap-2 rounded-xl p-2 transition-colors ${selectedId === source.id ? "bg-background shadow-sm ring-1 ring-border" : "hover:bg-background/70"}`}
              >
                <button
                  className="min-w-0 flex-1 text-left"
                  aria-current={selectedId === source.id ? "true" : undefined}
                  onClick={() => onSelect(source.id)}
                >
                  <span className="flex h-6 min-w-0 items-center gap-2">
                    {source.type === "YOUTUBE" ? (
                      <FileVideo
                        size={16}
                        className="shrink-0 text-muted-foreground"
                      />
                    ) : source.type === "WEBSITE" ? (
                      <Globe
                        size={16}
                        className="shrink-0 text-muted-foreground"
                      />
                    ) : (
                      <FileText
                        size={16}
                        className="shrink-0 text-muted-foreground"
                      />
                    )}
                    <span className="truncate text-sm font-medium leading-6">
                      {source.title}
                    </span>
                  </span>
                  <span className="mt-1 block pl-6">
                    <span className="text-xs text-muted-foreground">
                      {sourceTypes[source.type]}
                    </span>
                    {source.status !== "READY" && (
                      <span className="ml-2">
                        <SourceStatus status={source.status} />
                      </span>
                    )}
                  </span>
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Manage ${source.title}`}
                      />
                    }
                  >
                    <MoreHorizontal size={16} />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => {
                        remove.reset();
                        setDeleteTarget(source);
                      }}
                    >
                      <Trash2 /> Delete source
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) {
            setDeleteTarget(null);
            remove.reset();
          }
        }}
      >
        <DialogContent showCloseButton={!remove.isPending}>
          <DialogTitle>Delete source?</DialogTitle>
          <DialogDescription>
            Delete {deleteTarget?.title}? This cannot be undone.
          </DialogDescription>
          {remove.error && <ErrorNotice error={remove.error} />}
          <DialogFooter>
            <DialogClose
              render={<Button variant="outline" disabled={remove.isPending} />}
            >
              Cancel
            </DialogClose>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => {
                if (deleteTarget) remove.mutate(deleteTarget);
              }}
            >
              {remove.isPending ? "Deleting…" : "Confirm delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <p className="border-t px-5 py-4 text-[11px] leading-5 text-muted-foreground">
        Your sources, organized for a clearer view.
      </p>
    </div>
  );
}
