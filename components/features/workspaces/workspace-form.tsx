"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api/client";
import { workspaceKey, type Workspace } from "@/lib/api/types";
import { useSession } from "../auth/session-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { ErrorNotice } from "../shared";
import { Check } from "lucide-react";
import { defaultWorkspaceAccent, getWorkspaceAccent, workspaceAccents } from "@/lib/workspace-accent";

export function WorkspaceForm({ workspace }: { workspace?: Workspace }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(workspace?.title || "");
  const [description, setDescription] = useState(workspace?.description || "");
  const [accent, setAccent] = useState(() => getWorkspaceAccent(workspace?.accentColor));
  const { user } = useSession();
  const client = useQueryClient();
  const router = useRouter();
  const mutation = useMutation({
    mutationFn: () =>
      api<Workspace>(
        `/api/workspaces${workspace ? `/${encodeURIComponent(workspace.id)}` : ""}`,
        {
          method: workspace ? "PATCH" : "POST",
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            accentColor: accent,
          }),
        },
      ),
    onSuccess: async (saved) => {
      await client.invalidateQueries({ queryKey: workspaceKey(user.id) });
      setOpen(false);
      if (!workspace) {
        setTitle("");
        setDescription("");
        setAccent(defaultWorkspaceAccent);
        router.push(`/workspaces/${encodeURIComponent(saved.id)}`);
      }
    },
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!mutation.isPending) {
          setOpen(value);
          mutation.reset();
        }
      }}
    >
      <DialogTrigger
        render={
          <Button variant={workspace ? "outline" : "default"} size="lg" />
        }
      >
        {workspace ? "Edit workspace" : "Create workspace"}
      </DialogTrigger>
      <DialogContent showCloseButton={!mutation.isPending}>
        <DialogTitle>
          {workspace ? "Edit workspace" : "Create a workspace"}
        </DialogTitle>
        <DialogDescription>
          Give your learning a place of its own.
        </DialogDescription>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (title.trim() && !mutation.isPending) mutation.mutate();
          }}
          className="space-y-5"
        >
          <div className="space-y-2">
            <label htmlFor="workspace-title">Title</label>
            <Input
              id="workspace-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              required
              placeholder="e.g. The science of better sleep"
              disabled={mutation.isPending}
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="workspace-description">
              Description{" "}
              <span className="text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id="workspace-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={500}
              rows={3}
              disabled={mutation.isPending}
              placeholder="What would you like to explore?"
            />
          </div>
          <fieldset className="space-y-3" disabled={mutation.isPending}>
            <legend className="mb-3 text-sm font-medium">Accent</legend>
            <div className="flex flex-wrap items-center gap-3">
              {workspaceAccents.map((choice) => (
                <label key={choice.value} className="relative cursor-pointer rounded-full">
                  <input type="radio" name="workspace-accent" value={choice.value} checked={accent === choice.value} onChange={() => setAccent(choice.value)} className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0" aria-label={`${choice.name} accent`} />
                  <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full shadow-sm transition-transform peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-foreground peer-checked:ring-2 peer-checked:ring-foreground/70 peer-checked:ring-offset-4 peer-checked:ring-offset-popover hover:scale-105 motion-reduce:transition-none sm:size-12" style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${choice.value}, white 38%), ${choice.value})` }}>
                    {accent === choice.value && <Check size={20} strokeWidth={2.5} className="text-black/75" />}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {mutation.error && <ErrorNotice error={mutation.error} />}
          <DialogFooter>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  disabled={mutation.isPending}
                />
              }
            >
              Cancel
            </DialogClose>
            <Button
              type="submit"
              disabled={!title.trim() || mutation.isPending}
            >
              {mutation.isPending
                ? "Saving…"
                : workspace
                  ? "Save changes"
                  : "Create workspace"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
