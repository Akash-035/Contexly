"use client";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Upload } from "lucide-react";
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
import { api, ApiError } from "@/lib/api/client";
import { sourceKey, type Source, type SourceType } from "@/lib/api/types";
import {
  validatePdf,
  validWebUrl,
  validYoutubeUrl,
} from "@/lib/source-validation";
import { useSession } from "../auth/session-provider";
import { ErrorNotice } from "../shared";

export function SourceForm({
  workspaceId,
  onCreated,
}: {
  workspaceId: string;
  onCreated: (id: string) => void;
}) {
  const { user } = useSession();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<SourceType>("TEXT");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File>();
  const fileRef = useRef<HTMLInputElement>(null);
  const isText = type === "TEXT" || type === "MARKDOWN";
  const mutation = useMutation({
    mutationFn: async () => {
      const base = `/api/workspaces/${encodeURIComponent(workspaceId)}/sources`;
      if (isText) {
        if (!title.trim() || !content.trim())
          throw new ApiError(400, "A title and content are required.");
        return api<Source>(base, {
          method: "POST",
          body: JSON.stringify({
            type,
            title: title.trim(),
            content: content.trim(),
          }),
        });
      }
      if (type === "PDF") {
        const problem = validatePdf(file);
        if (problem) throw new ApiError(400, problem);
        const body = new FormData();
        body.append("file", file!);
        if (title.trim()) body.append("title", title.trim());
        return api<Source>(`${base}/upload`, { method: "POST", body });
      }
      if (
        !(type === "YOUTUBE"
          ? validYoutubeUrl(url.trim())
          : validWebUrl(url.trim()))
      )
        throw new ApiError(
          400,
          type === "YOUTUBE"
            ? "Enter a valid YouTube URL."
            : "Enter an http or https website URL.",
        );
      return api<Source>(
        `${base}/import/${type === "WEBSITE" ? "website" : "youtube"}`,
        {
          method: "POST",
          body: JSON.stringify({
            url: url.trim(),
            ...(title.trim() ? { title: title.trim() } : {}),
          }),
        },
      );
    },
    onSuccess: (saved) => {
      setOpen(false);
      setTitle("");
      setContent("");
      setUrl("");
      setFile(undefined);
      onCreated(saved.id);
    },
    onSettled: () =>
      client.invalidateQueries({ queryKey: sourceKey(user.id, workspaceId) }),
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
        render={<Button size="lg" className="source-add-button w-full rounded-lg" />}
      >
        <Plus />
        Add source
      </DialogTrigger>
      <DialogContent
        className="max-h-[90svh] overflow-y-auto sm:max-w-xl"
        showCloseButton={!mutation.isPending}
      >
        <DialogTitle>Add a source</DialogTitle>
        <DialogDescription>
          Bring something worth learning into your workspace.
        </DialogDescription>
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!mutation.isPending) mutation.mutate();
          }}
        >
          <div className="space-y-2">
            <label htmlFor="source-kind">Source type</label>
            <select
              id="source-kind"
              className="native-field"
              value={type}
              disabled={mutation.isPending}
              onChange={(event) => {
                setType(event.target.value as SourceType);
                mutation.reset();
              }}
            >
              <option value="TEXT">Text</option>
              <option value="MARKDOWN">Markdown</option>
              <option value="PDF">PDF document</option>
              <option value="WEBSITE">Website</option>
              <option value="YOUTUBE">YouTube video</option>
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="source-title">
              Title
              {!isText && (
                <span className="text-muted-foreground"> (optional)</span>
              )}
            </label>
            <Input
              id="source-title"
              maxLength={200}
              required={isText}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              disabled={mutation.isPending}
              placeholder="Give this source a name"
            />
          </div>
          {isText ? (
            <div className="space-y-2">
              <label htmlFor="source-content">Content</label>
              <Textarea
                id="source-content"
                rows={8}
                className="max-h-64"
                value={content}
                onChange={(event) => setContent(event.target.value)}
                required
                disabled={mutation.isPending}
                placeholder="Paste your notes or reading here…"
              />
            </div>
          ) : type === "PDF" ? (
            <div className="space-y-3">
              <label htmlFor="source-file" className="flex items-center gap-2">
                <Upload size={16} />
                PDF document · up to 10 MiB
              </label>
              <input
                ref={fileRef}
                id="source-file"
                type="file"
                accept="application/pdf,.pdf"
                disabled={mutation.isPending}
                onChange={(event) => {
                  setFile(event.target.files?.[0]);
                  mutation.reset();
                }}
                className="w-full rounded-lg border p-3 text-sm file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-2"
              />
              {file && validatePdf(file) && (
                <p role="alert" className="text-sm text-destructive">
                  {validatePdf(file)}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <label htmlFor="source-url">
                {type === "YOUTUBE" ? "YouTube URL" : "Website URL"}
              </label>
              <Input
                id="source-url"
                type="url"
                required
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                disabled={mutation.isPending}
                placeholder="https://…"
              />
            </div>
          )}
          {mutation.error && (
            <>
              <ErrorNotice error={mutation.error} />
              <p className="text-xs text-muted-foreground">
                Check your source list before retrying; your source may already
                have been saved.
              </p>
            </>
          )}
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
              disabled={
                mutation.isPending ||
                (isText && (!title.trim() || !content.trim())) ||
                (type === "PDF" && !!validatePdf(file))
              }
            >
              {mutation.isPending ? "Adding source…" : "Add source"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
