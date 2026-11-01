"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, PanelLeft } from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import { privateKey, workspaceKey } from "@/lib/api/types";
import { useWorkspace } from "@/hooks/use-workspaces";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { useSession } from "../auth/session-provider";
import { AppHeader } from "../auth/app-header";
import { Busy, Empty, ErrorNotice } from "../shared";
import { ConfirmDelete } from "../confirm-delete";
import { WorkspaceForm } from "./workspace-form";
import { SourceLibrary } from "../sources/source-library";
import { SourceReader } from "../sources/source-reader";
import { WorkspaceChat } from "../chat/workspace-chat";
import { ConversationHistory } from "../chat/conversation-history";
import { LearningTools } from "../learning/learning-tools";

export function WorkspaceScreen({ workspaceId }: { workspaceId: string }) {
  const query = useWorkspace(workspaceId);
  const { user } = useSession();
  const client = useQueryClient();
  const router = useRouter();
  const search = useSearchParams();
  const sourceId = search.get("source");
  const [drawer, setDrawer] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [view, setView] = useState<"chat" | "source" | "learning">(
    sourceId ? "source" : "chat",
  );
  function selectSource(id: string | null) {
    const params = new URLSearchParams(search);
    if (id) params.set("source", id);
    else params.delete("source");
    router.push(
      `/workspaces/${encodeURIComponent(workspaceId)}${params.size ? `?${params}` : ""}`,
      { scroll: false },
    );
    setDrawer(false);
    if (id) setView("source");
  }
  const sidebar = (
    <div className="flex h-full min-h-0 flex-col">
      <ConversationHistory workspaceId={workspaceId} selected={conversationId} onSelect={(id) => { setConversationId(id); setView("chat"); setDrawer(false); }} />
      <div className="min-h-0 flex-1">
    <SourceLibrary
      workspaceId={workspaceId}
      selectedId={sourceId}
      onSelect={selectSource}
      onRemoved={(ids) => {
        if (sourceId && ids.includes(sourceId)) selectSource(null);
      }}
    />
      </div>
    </div>
  );
  return (
    <div className="flex h-svh min-h-[32rem] flex-col overflow-hidden">
      <AppHeader />
      {query.isPending ? (
        <Busy />
      ) : query.error ? (
        <main className="mx-auto max-w-xl p-6">
          {query.error instanceof ApiError && query.error.status === 404 ? (
            <Empty
              title="Workspace unavailable"
              detail="This workspace may have been removed or is not accessible to your account."
            >
              <Link href="/workspaces" className="text-sm underline">
                Back to workspaces
              </Link>
            </Empty>
          ) : (
            <ErrorNotice
              error={query.error}
              retry={() => void query.refetch()}
            />
          )}
        </main>
      ) : (
        <>
          <header className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-5 md:px-10">
            <div className="min-w-0 basis-full sm:flex-1 sm:basis-auto">
              <Link
                href="/workspaces"
                className="mb-3 inline-flex items-center gap-2 text-xs text-muted-foreground"
              >
                <ArrowLeft size={13} />
                All workspaces
              </Link>
              <h1 className="truncate text-xl font-medium tracking-tight">
                {query.data.title}
              </h1>
              {query.data.description && (
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                  {query.data.description}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <WorkspaceForm
                key={query.data.updatedAt}
                workspace={query.data}
              />
              <ConfirmDelete
                label="Delete workspace"
                description="This removes the workspace, conversations, and all its sources."
                action={() =>
                  api(`/api/workspaces/${encodeURIComponent(workspaceId)}`, {
                    method: "DELETE",
                  })
                }
                onSuccess={() => {
                  client.removeQueries({ queryKey: privateKey(user.id) });
                  router.push("/workspaces");
                }}
                onSettled={() =>
                  client.invalidateQueries({ queryKey: workspaceKey(user.id) })
                }
              />
            </div>
          </header>
          <div className="border-b p-3 lg:hidden">
            <Sheet open={drawer} onOpenChange={setDrawer}>
              <SheetTrigger render={<Button variant="outline" />}>
                <PanelLeft />
                Browse sources
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-[min(90vw,350px)] bg-sidebar pt-6"
              >
                <SheetTitle className="px-5">Workspace sources</SheetTitle>
                <SheetDescription className="sr-only">
                  Select, add, or manage your sources.
                </SheetDescription>
                {sidebar}
              </SheetContent>
            </Sheet>
          </div>
          <div className="flex min-h-0 flex-1">
            <aside
              aria-label="Source library"
              className="hidden min-h-0 w-80 shrink-0 border-r bg-sidebar lg:block"
            >
              {sidebar}
            </aside>
            <main className="flex min-h-0 min-w-0 flex-1 flex-col">
              <nav
                aria-label="Workspace view"
                className="flex shrink-0 gap-6 border-b px-6 text-sm md:px-8"
              >
                <button
                  type="button"
                  onClick={() => setView("chat")}
                  aria-current={view === "chat" ? "page" : undefined}
                  className={`border-b-2 py-4 ${view === "chat" ? "border-primary font-medium text-primary" : "border-transparent text-muted-foreground"}`}
                >
                  Chat
                </button>
                <button
                  type="button"
                  onClick={() => setView("source")}
                  aria-current={view === "source" ? "page" : undefined}
                  className={`border-b-2 py-4 ${view === "source" ? "border-primary font-medium text-primary" : "border-transparent text-muted-foreground"}`}
                >
                  Source reader
                </button>
                <button type="button" onClick={() => setView("learning")} aria-current={view === "learning" ? "page" : undefined} className={`border-b-2 py-4 ${view === "learning" ? "border-primary font-medium text-primary" : "border-transparent text-muted-foreground"}`}>Learning tools</button>
              </nav>
              <div className="min-h-0 flex-1" hidden={view !== "chat"}>
                <WorkspaceChat
                  workspaceId={workspaceId}
                  onOpenSource={selectSource}
                  selected={conversationId}
                  onSelect={setConversationId}
                />
              </div>
              {view === "source" && <div className="min-h-0 flex-1 overflow-y-auto">
                <SourceReader
                  workspaceId={workspaceId}
                  sourceId={sourceId}
                  onDeleted={() => selectSource(null)}
                />
              </div>}
              {view === "learning" && <div className="min-h-0 flex-1 overflow-y-auto"><LearningTools workspaceId={workspaceId} /></div>}
            </main>
          </div>
        </>
      )}
    </div>
  );
}
