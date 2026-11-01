"use client";
import Link from "next/link";
import { AppHeader } from "@/components/features/auth/app-header";
import { useSession } from "@/components/features/auth/session-provider";
import { ModeToggle } from "@/components/ui/mode-toggle";

export default function SettingsPage() {
  const { user } = useSession();
  return <div className="min-h-svh"><AppHeader /><main className="mx-auto max-w-3xl px-6 py-12"><Link href="/workspaces" className="text-sm text-muted-foreground underline">Back to workspaces</Link><h1 className="mt-6 text-3xl font-medium">Settings</h1><section className="mt-8 border-t py-6"><h2 className="font-medium">Account</h2><dl className="mt-4 space-y-3 text-sm"><div><dt className="text-muted-foreground">Name</dt><dd>{user.name}</dd></div><div><dt className="text-muted-foreground">Email</dt><dd>{user.email}</dd></div></dl><p className="mt-4 text-sm text-muted-foreground">Your profile is provided by your sign-in account.</p></section><section className="border-t py-6"><h2 className="font-medium">Appearance</h2><div className="mt-4 flex items-center gap-4 text-sm"><span>Theme</span><ModeToggle /></div></section></main></div>;
}
