export type Workspace = {
  id: string;
  title: string;
  description: string | null;
  icon: string | null;
  accentColor: string | null;
  defaultModel: string;
  createdAt: string;
  updatedAt: string;
  _count?: { sources: number; conversations: number };
  readySourceCount?: number;
};
export type SourceType = "TEXT" | "MARKDOWN" | "PDF" | "WEBSITE" | "YOUTUBE";
export type SourceStatus = "PENDING" | "PROCESSING" | "READY" | "FAILED";
export type Source = {
  id: string;
  workspaceId: string;
  title: string;
  type: SourceType;
  status: SourceStatus;
  content: string | null;
  url: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
};
export type Session = {
  user: { id: string; name: string; email: string; image?: string | null };
};
export const privateKey = (userId: string) => ["private", userId] as const;
export const workspaceKey = (userId: string) =>
  [...privateKey(userId), "workspaces"] as const;
export const sourceKey = (userId: string, workspaceId: string) =>
  [...privateKey(userId), "sources", workspaceId] as const;
export function processingInterval(sources?: Source[]): number | false {
  return sources?.some(
    (source) => source.status === "PENDING" || source.status === "PROCESSING",
  )
    ? 3000
    : false;
}
