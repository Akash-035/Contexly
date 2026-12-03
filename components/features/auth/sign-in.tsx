"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, BookOpen, FileText, Globe } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/ui/mode-toggle";
import { Brand, Busy, ErrorNotice } from "../shared";
import { useSessionQuery } from "./session-provider";

export function SignIn() {
  const session = useSessionQuery();
  const router = useRouter();
  const search = useSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    if (session.data) router.replace("/workspaces");
  }, [session.data, router]);
  async function signIn() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: `${location.origin}/workspaces`,
        errorCallbackURL: `${location.origin}/sign-in?error=auth`,
      });
      if (result.error)
        throw new ApiError(
          result.error.status || 400,
          result.error.message || "Sign-in failed. Please try again.",
        );
    } catch (error) {
      setError(error instanceof Error ? error : new Error("Sign-in failed"));
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="min-h-svh bg-sidebar">
      <header className="flex items-center justify-between px-6 py-6 md:px-12">
        <Brand />
        <ModeToggle />
      </header>
      <main className="mx-auto grid min-h-[75svh] max-w-6xl items-center gap-16 px-6 py-12 lg:grid-cols-2 lg:px-12">
        <section className="max-w-lg">
          <p className="mb-5 text-xs font-medium uppercase tracking-[.2em] text-primary">
            Private beta · By invitation
          </p>
          <h1 className="text-4xl leading-tight font-medium tracking-[-.045em] sm:text-6xl">
            A little clarity.
            <br />A lot to discover.
          </h1>
          <p className="mt-6 max-w-sm text-base leading-7 text-muted-foreground">
            Bring your reading together. Make room for your next idea.
          </p>
          <div className="mt-12 max-w-sm border-t pt-7">
            <h2 className="mb-4 text-lg font-medium">Sign in to Contextly</h2>
            {session.isPending ? (
              <Busy label="Checking your session…" />
            ) : session.error ? (
              <ErrorNotice
                error={session.error}
                retry={() => void session.refetch()}
              />
            ) : session.data ? (
              <Busy label="Opening your workspaces…" />
            ) : (
              <>
                {(error || search.has("error")) && (
                  <ErrorNotice
                    error={
                      error ||
                      new ApiError(
                        400,
                        "Sign-in was not completed. Contextly is invite-only; use an invited Google account.",
                      )
                    }
                  />
                )}
                <Button
                  size="lg"
                  className="h-12 w-full justify-between rounded-xl px-5"
                  disabled={pending}
                  onClick={() => void signIn()}
                >
                  {pending ? "Connecting to Google…" : "Continue with Google"}
                  <ArrowRight size={18} />
                </Button>
                <p className="mt-4 text-xs leading-5 text-muted-foreground">
                  Use your invited Google email. Access is limited to approved beta members.
                </p>
              </>
            )}
          </div>
        </section>
        <section
          aria-label="Organize your learning"
          className="relative hidden min-h-[440px] items-center justify-center overflow-hidden rounded-[2rem] bg-background lg:flex"
        >
          <div className="absolute inset-0 opacity-40 study-grid" />
          <div className="relative w-72 -rotate-3 rounded-2xl border bg-sidebar p-7 shadow-xl shadow-foreground/5">
            <BookOpen className="mb-12 text-primary" size={30} />
            <p className="text-xs uppercase tracking-widest text-muted-foreground">
              One place for
            </p>
            <p className="mt-2 text-3xl font-medium tracking-tight">
              curious minds.
            </p>
            <div className="mt-9 space-y-4 border-t pt-5 text-sm text-muted-foreground">
              <p className="flex items-center gap-3">
                <FileText size={16} />
                Notes & documents
              </p>
              <p className="flex items-center gap-3">
                <Globe size={16} />
                Things worth keeping
              </p>
            </div>
          </div>
        </section>
      </main>
      <footer className="px-6 py-6 text-xs text-muted-foreground md:px-12">
        A workspace for what you’re learning.
      </footer>
    </div>
  );
}
