"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, BookOpen, Layers, MessageSquare, Sparkles } from "lucide-react";
import { AppHeader } from "../auth/app-header";
import { useWorkspaces } from "@/hooks/use-workspaces";
import { Busy, Empty, ErrorNotice } from "../shared";
import { WorkspaceForm } from "./workspace-form";
import { getWorkspaceAccent } from "@/lib/workspace-accent";

export function WorkspaceList() {
  const query = useWorkspaces();
  const [search, setSearch] = useState("");
  const workspaces = query.data;
  const filteredWorkspaces = workspaces?.filter((workspace) => `${workspace.title} ${workspace.description ?? ""}`.toLowerCase().includes(search.trim().toLowerCase()));
  const hasCounts = workspaces?.every((workspace) => workspace._count && workspace.readySourceCount !== undefined);
  const stats = [
    { label: "Workspaces", value: workspaces?.length, icon: Layers },
    { label: "Sources", value: hasCounts ? workspaces?.reduce((sum, workspace) => sum + workspace._count!.sources, 0) : undefined, icon: BookOpen },
    { label: "Ready to ask", value: hasCounts ? workspaces?.reduce((sum, workspace) => sum + workspace.readySourceCount!, 0) : undefined, icon: Sparkles },
    { label: "Conversations", value: hasCounts ? workspaces?.reduce((sum, workspace) => sum + workspace._count!.conversations, 0) : undefined, icon: MessageSquare },
  ];
  return (
    <div className="min-h-svh bg-background">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-6 py-12 md:px-10 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="mb-3 text-xs font-medium uppercase tracking-[.18em] text-primary">
              Your library
            </p>
            <h1 className="text-4xl font-medium tracking-tight">Workspaces</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              Pick up where your curiosity left off.
            </p>
          </div>
          <WorkspaceForm />
        </div>
        <section aria-label="Your library at a glance" className="relative mt-10 grid grid-cols-2 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-border before:to-transparent after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-gradient-to-r after:from-transparent after:via-border after:to-transparent sm:grid-cols-4">
          {stats.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex min-h-20 items-center gap-3 px-4 py-3 odd:border-r [&:nth-child(-n+2)]:border-b sm:gap-4 sm:border-r sm:px-5 sm:[&:nth-child(-n+2)]:border-b-0 sm:[&:last-child]:border-r-0">
              <Icon aria-hidden="true" size={20} strokeWidth={1.7} className="shrink-0 text-primary" />
              <div>
                <p className="text-xl font-medium tabular-nums tracking-tight">{value ?? "—"}</p>
                <p className="text-xs text-muted-foreground sm:text-sm">{label}</p>
              </div>
            </div>
          ))}
        </section>
        <div className="mt-10">
          {workspaces && workspaces.length > 0 && <label className="mb-5 block max-w-sm text-sm"><span className="sr-only">Search workspaces</span><input className="native-field w-full" type="search" placeholder="Search workspaces…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>}
          {query.isPending ? (
            <Busy label="Loading workspaces…" />
          ) : query.error ? (
            <ErrorNotice
              error={query.error}
              retry={() => void query.refetch()}
            />
          ) : !query.data?.length ? (
            <Empty
              title="Your next idea starts here"
              detail="Create a workspace to collect notes, documents, and sources on a topic you care about."
            />
          ) : !filteredWorkspaces?.length ? (
            <Empty title="No matching workspaces" detail="Try another search or clear the search field." />
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredWorkspaces.map((workspace) => (
                <li key={workspace.id} className="min-w-0">
                  <Link
                    href={`/workspaces/${encodeURIComponent(workspace.id)}`}
                    className="group relative flex min-h-52 h-full flex-col overflow-hidden rounded-2xl border bg-card p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-foreground/5 motion-reduce:transform-none motion-reduce:transition-none"
                  >
                    <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: getWorkspaceAccent(workspace.accentColor) }} />
                    <div className="flex items-start justify-between gap-4">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `color-mix(in srgb, ${getWorkspaceAccent(workspace.accentColor)} 25%, transparent)`, color: getWorkspaceAccent(workspace.accentColor) }}>
                        <BookOpen size={21} strokeWidth={1.7} />
                      </span>
                      <ArrowUpRight className="shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none" size={18} />
                    </div>
                    <div className="mt-5 min-w-0 flex-1">
                      <h2 className="truncate text-lg font-medium tracking-tight" title={workspace.title}>
                        {workspace.title}
                      </h2>
                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">
                        {workspace.description || "Your space for notes and sources."}
                      </p>
                    </div>
                    <span className="mt-5 text-xs text-muted-foreground">
                      Updated {new Date(workspace.updatedAt).toLocaleDateString(
                        "en-IN",
                        { day: "numeric", month: "short", year: "numeric" },
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="mt-8 text-xs text-muted-foreground">
          A little reading. A new perspective.
        </p>
      </main>
    </div>
  );
}
