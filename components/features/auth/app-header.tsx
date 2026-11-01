"use client";
import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/ui/mode-toggle";
import { Brand, ErrorNotice } from "../shared";
import { useSession } from "./session-provider";
export function AppHeader() {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  async function signOut() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const result = await authClient.signOut();
      if (result.error)
        throw new ApiError(
          result.error.status || 400,
          result.error.message || "Sign-out failed. Please retry.",
        );
      await queryClient.cancelQueries({ queryKey: ["private"] });
      queryClient.removeQueries({ queryKey: ["private"] });
      queryClient.setQueryData(["session"], null);
      const channel = new BroadcastChannel("contextly-session");
      channel.postMessage("sign-out");
      channel.close();
    } catch (error) {
      setError(error);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <header className="flex h-20 items-center justify-between gap-4 border-b px-5 md:px-10">
        <Brand />
        <div className="flex min-w-0 items-center gap-3">
          <span className="hidden max-w-48 truncate text-sm text-muted-foreground sm:block">
            {user.name}
          </span>
          <ModeToggle />
          <Link href="/workspaces/settings" className="text-sm text-muted-foreground hover:text-foreground">Settings</Link>
          <Button
            variant="ghost"
            disabled={pending}
            onClick={() => void signOut()}
            aria-label="Sign out"
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">
              {pending ? "Signing out…" : "Sign out"}
            </span>
          </Button>
        </div>
      </header>
      {error != null && (
        <div className="mx-auto max-w-3xl px-5">
          <ErrorNotice error={error} retry={() => void signOut()} />
        </div>
      )}
    </>
  );
}
