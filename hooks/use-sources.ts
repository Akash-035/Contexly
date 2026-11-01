"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { processingInterval, sourceKey, type Source } from "@/lib/api/types";
import { useSession } from "@/components/features/auth/session-provider";
export function useSources(
  workspaceId: string,
  filters: { q: string; type: string; status: string },
) {
  const { user } = useSession();
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (value.trim()) params.set(key, value.trim());
  return useQuery({
    queryKey: [...sourceKey(user.id, workspaceId), "list", filters],
    queryFn: ({ signal }) =>
      api<Source[]>(
        `/api/workspaces/${encodeURIComponent(workspaceId)}/sources?${params}`,
        { signal },
      ),
    refetchInterval: (query) =>
      query.state.error ? false : processingInterval(query.state.data),
    refetchIntervalInBackground: false,
  });
}
export function useSource(workspaceId: string, sourceId: string | null) {
  const { user } = useSession();
  return useQuery({
    queryKey: [...sourceKey(user.id, workspaceId), "detail", sourceId],
    queryFn: ({ signal }) =>
      api<Source>(
        `/api/workspaces/${encodeURIComponent(workspaceId)}/sources/${encodeURIComponent(sourceId!)}`,
        { signal },
      ),
    enabled: !!sourceId,
    refetchInterval: (query) =>
      query.state.error
        ? false
        : processingInterval(query.state.data ? [query.state.data] : []),
    refetchIntervalInBackground: false,
  });
}
