"use client";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { ErrorNotice } from "./shared";
export function ConfirmDelete({
  label,
  description,
  action,
  onSuccess,
  onSettled,
  onError,
}: {
  label: string;
  description: string;
  action: () => Promise<unknown>;
  onSuccess?: () => void;
  onSettled?: () => Promise<unknown>;
  onError?: (error: Error) => void;
}) {
  const [open, setOpen] = useState(false);
  const mutation = useMutation({
    mutationFn: action,
    onSuccess: () => {
      setOpen(false);
      onSuccess?.();
    },
    onError,
    onSettled,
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
      <DialogTrigger render={<Button variant="destructive" />}>
        {label}
      </DialogTrigger>
      <DialogContent showCloseButton={!mutation.isPending}>
        <DialogTitle>{label}?</DialogTitle>
        <DialogDescription>
          {description} This cannot be undone.
        </DialogDescription>
        {mutation.error && <ErrorNotice error={mutation.error} />}
        <DialogFooter>
          <DialogClose
            render={<Button variant="outline" disabled={mutation.isPending} />}
          >
            Cancel
          </DialogClose>
          <Button
            variant="destructive"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? "Deleting…" : "Confirm delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
