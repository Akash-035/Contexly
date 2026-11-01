"use client";
import { createContext, useContext, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api, retryQuery, SESSION_EXPIRED_EVENT } from "@/lib/api/client";
import type { Session } from "@/lib/api/types";
import { Busy, ErrorNotice } from "../shared";

const sessionKey = ["session"] as const;
const SessionContext = createContext<Session | null>(null);
export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("Session required");
  return session;
}
export function useSessionQuery() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: ({ signal }) =>
      api<Session | null>("/api/auth/get-session", { signal }),
    retry: retryQuery,
    staleTime: 0,
  });
}
export function SessionEvents({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  useEffect(() => {
    const expire = () => {
      void queryClient.cancelQueries({ queryKey: sessionKey });
      void queryClient.cancelQueries({ queryKey: ["private"] });
      queryClient.removeQueries({ queryKey: ["private"] });
      queryClient.setQueryData(sessionKey, null);
    };
    const channel = new BroadcastChannel("contextly-session");
    channel.onmessage = (event) => {
      if (event.data === "sign-out") expire();
      else void queryClient.invalidateQueries({ queryKey: sessionKey });
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, expire);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, expire);
      channel.close();
    };
  }, [queryClient]);
  return children;
}
export function SessionGate({ children }: { children: React.ReactNode }) {
  const query = useSessionQuery();
  const router = useRouter();
  const queryClient = useQueryClient();
  const lastUser = useRef<string | undefined>(undefined);
  const id = query.data?.user.id;
  useEffect(() => {
    if (lastUser.current && lastUser.current !== id) {
      void queryClient.cancelQueries({
        queryKey: ["private", lastUser.current],
      });
      queryClient.removeQueries({ queryKey: ["private", lastUser.current] });
    }
    lastUser.current = id;
    if (!query.isPending && !query.error && !query.data)
      router.replace("/sign-in");
  }, [id, query.data, query.isPending, query.error, queryClient, router]);
  if (query.isPending || !query.isFetchedAfterMount)
    return <Busy label="Checking your session…" />;
  if (query.error)
    return (
      <main className="mx-auto max-w-lg p-8">
        <ErrorNotice error={query.error} retry={() => void query.refetch()} />
      </main>
    );
  if (!query.data) return <Busy label="Returning to sign-in…" />;
  return (
    <SessionContext value={query.data}>
      <div key={id}>{children}</div>
    </SessionContext>
  );
}
