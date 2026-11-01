"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { workspaceKey, type Workspace } from "@/lib/api/types";
import { useSession } from "@/components/features/auth/session-provider";
export function useWorkspaces() {
  const { user } = useSession();
  return useQuery({
    queryKey: workspaceKey(user.id),
    queryFn: ({ signal }) => api<Workspace[]>("/api/workspaces", { signal }),
  });
}
export function useWorkspace(id: string) {
  const { user } = useSession();
  return useQuery({
    queryKey: [...workspaceKey(user.id), id],
    queryFn: ({ signal }) =>
      api<Workspace>(`/api/workspaces/${encodeURIComponent(id)}`, { signal }),
  });
}
