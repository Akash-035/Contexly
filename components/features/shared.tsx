"use client";
import Link from "next/link";
import { BookOpen, LoaderCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api/client";

export function Brand() {
  return (
    <Link
      href="/workspaces"
      className="inline-flex items-center gap-2.5 text-xl font-semibold tracking-tight"
      aria-label="Contextly home"
    >
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <BookOpen size={19} />
      </span>
      contextly<span className="text-primary">.</span>
    </Link>
  );
}
export function Busy({
  label = "Loading your workspace…",
}: {
  label?: string;
}) {
  return (
    <div
      role="status"
      className="flex min-h-48 items-center justify-center gap-3 text-sm text-muted-foreground"
    >
      <LoaderCircle
        size={18}
        className="animate-spin motion-reduce:animate-none"
      />
      {label}
    </div>
  );
}
export function ErrorNotice({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="my-3 rounded-xl border border-destructive/25 bg-destructive/5 p-4 text-sm"
    >
      <p>{errorMessage(error)}</p>
      {retry && (
        <Button variant="outline" className="mt-3" onClick={retry}>
          <RotateCcw />
          Try again
        </Button>
      )}
    </div>
  );
}
export function Empty({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-20 text-center">
      <BookOpen className="mb-6 text-primary" size={30} strokeWidth={1.3} />
      <h2 className="text-xl font-medium tracking-tight">{title}</h2>
      <p className="mt-3 mb-6 text-sm leading-6 text-muted-foreground">
        {detail}
      </p>
      {children}
    </div>
  );
}
