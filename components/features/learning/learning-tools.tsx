"use client";

import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, RotateCcw, Sparkles } from "lucide-react";
import { useSources } from "@/hooks/use-sources";
import { api, errorMessage } from "@/lib/api/client";
import { privateKey } from "@/lib/api/types";
import { useSession } from "../auth/session-provider";
import { Busy, ErrorNotice } from "../shared";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

type ToolType = "SUMMARY" | "TAKEAWAYS" | "FLASHCARDS" | "QUIZ";
type Flashcard = { front: string; back: string };
type Content = {
  markdown?: string;
  items?: string[];
  cards?: Flashcard[];
  questions?: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
};
type Artifact = {
  id: string;
  title: string;
  type: ToolType;
  sourceIds: string[];
  status: "PENDING" | "PROCESSING" | "READY" | "FAILED";
  content: Content | null;
  metadata: { processingError?: string } | null;
};
type Generation = { type: ToolType; sourceIds: string[] };
const labels: Record<ToolType, string> = {
  SUMMARY: "Summary",
  TAKEAWAYS: "Key takeaways",
  FLASHCARDS: "Flashcards",
  QUIZ: "Quiz",
};

export function LearningTools({ workspaceId }: { workspaceId: string }) {
  const { user } = useSession();
  const client = useQueryClient();
  const [type, setType] = useState<ToolType>("SUMMARY");
  const [selected, setSelected] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const sources = useSources(workspaceId, { q: "", type: "", status: "" });
  const ready =
    sources.data?.filter((source) => source.status === "READY") ?? [];
  const selectedReady = selected.filter((id) =>
    ready.some((source) => source.id === id),
  );
  const key = [...privateKey(user.id), "artifacts", workspaceId];
  const path = `/api/workspaces/${encodeURIComponent(workspaceId)}/artifacts`;
  const artifacts = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api<Artifact[]>(path, { signal }),
    refetchInterval: (query) =>
      !query.state.error &&
      query.state.data?.some(
        (item) => item.status === "PENDING" || item.status === "PROCESSING",
      )
        ? 3000
        : false,
    refetchIntervalInBackground: false,
  });
  const create = useMutation({
    mutationFn: (input: Generation) =>
      api<Artifact>(path, { method: "POST", body: JSON.stringify(input) }),
    onMutate: () => setActive(null),
    onSuccess: (item) => {
      client.setQueryData<Artifact[]>(key, (current) => [
        item,
        ...(current ?? []).filter((existing) => existing.id !== item.id),
      ]);
      setActive(item.id);
    },
    onSettled: () => void client.invalidateQueries({ queryKey: key }),
  });
  const artifact = artifacts.data?.find((item) => item.id === active);
  const saved =
    artifacts.data?.filter((item) => item.status !== "FAILED") ?? [];
  const failed =
    artifacts.data?.filter((item) => item.status === "FAILED") ?? [];
  const canRetry = (item: Artifact) =>
    item.sourceIds?.length > 0 &&
    item.sourceIds.every((id) => ready.some((source) => source.id === id));
  const retry = (item: Artifact) => {
    if (canRetry(item)) {
      setType(item.type);
      setSelected(item.sourceIds);
      create.mutate({ type: item.type, sourceIds: item.sourceIds });
    }
  };

  return (
    <section className="mx-auto max-w-4xl space-y-8 p-6 md:p-8">
      <div>
        <h2 className="text-xl font-medium">Learning tools</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Create study material from your ready sources.
        </p>
      </div>
      {sources.isPending ? (
        <Busy label="Loading sources…" />
      ) : sources.error ? (
        <ErrorNotice
          error={sources.error}
          retry={() => void sources.refetch()}
        />
      ) : (
        <div className="space-y-4 border-y py-5">
          <label className="block text-sm font-medium">
            Tool{" "}
            <select
              className="native-field ml-3"
              value={type}
              onChange={(event) => setType(event.target.value as ToolType)}
            >
              {Object.entries(labels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">
              Choose ready sources
            </legend>
            {ready.length ? (
              <div className="space-y-2">
                {ready.map((source) => (
                  <label
                    key={source.id}
                    className="flex items-center gap-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={selected.includes(source.id)}
                      onChange={(event) =>
                        setSelected((current) =>
                          event.target.checked
                            ? [...current, source.id]
                            : current.filter((id) => id !== source.id),
                        )
                      }
                    />
                    {source.title}
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Add a source and wait until it is ready.
              </p>
            )}
          </fieldset>
          <Button
            disabled={!selectedReady.length || create.isPending}
            onClick={() => create.mutate({ type, sourceIds: selectedReady })}
          >
            {create.isPending
              ? "Starting…"
              : `Generate ${labels[type].toLowerCase()}`}
          </Button>
          {create.error && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm"
            >
              <p className="font-medium">Generation failed</p>
              <p className="mt-1 text-muted-foreground">
                {errorMessage(create.error)}
              </p>
              <Button
                className="mt-3"
                variant="outline"
                disabled={create.isPending}
                onClick={() =>
                  create.variables && create.mutate(create.variables)
                }
              >
                <RotateCcw /> Try again
              </Button>
            </div>
          )}
          {create.isPending && (
            <p role="status" className="text-sm text-muted-foreground">
              Starting generation…
            </p>
          )}
          {artifact && (
            <article className="space-y-4 pt-3" aria-label="Generated material">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-primary">
                  Your result
                </p>
                <h3 className="mt-1 text-lg font-medium">{artifact.title}</h3>
              </div>
              {artifact.status === "FAILED" ? (
                <div
                  role="alert"
                  className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm"
                >
                  <p className="font-medium">Generation failed</p>
                  <p className="mt-1 text-muted-foreground">
                    {artifact.metadata?.processingError ||
                      "Something went wrong while generating your material."}
                  </p>
                  {canRetry(artifact) ? (
                    <Button
                      className="mt-3"
                      variant="outline"
                      disabled={create.isPending}
                      onClick={() => retry(artifact)}
                    >
                      <RotateCcw /> Try again
                    </Button>
                  ) : (
                    <p className="mt-2 text-muted-foreground">
                      The original sources must be ready to retry. Select
                      available sources to generate a new set.
                    </p>
                  )}
                </div>
              ) : artifact.status !== "READY" ? (
                <p role="status" className="text-sm text-muted-foreground">
                  Generating your study material…
                </p>
              ) : (
                <ArtifactContent key={artifact.id} content={artifact.content} />
              )}
            </article>
          )}
        </div>
      )}
      <div>
        <h3 className="font-medium">Your study materials</h3>
        {artifacts.isPending ? (
          <Busy label="Loading study materials…" />
        ) : artifacts.error ? (
          <ErrorNotice
            error={artifacts.error}
            retry={() => void artifacts.refetch()}
          />
        ) : !saved.length ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Your generated materials will appear here.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {saved.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  create.reset();
                  setActive(item.id);
                }}
                className={`block w-full border p-3 text-left text-sm ${active === item.id ? "border-primary" : "hover:bg-muted"}`}
              >
                <span className="font-medium">{item.title}</span>
                <span className="ml-3 text-muted-foreground">
                  {item.status.toLowerCase()}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      {!!failed.length && (
        <details className="border-t pt-5 text-sm">
          <summary className="cursor-pointer font-medium text-muted-foreground">
            Failed attempts ({failed.length})
          </summary>
          <div className="mt-3 space-y-2">
            {failed.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 border p-3"
              >
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {canRetry(item)
                      ? "Generation failed"
                      : "Original sources are no longer ready"}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!canRetry(item) || create.isPending}
                  onClick={() => retry(item)}
                >
                  <RotateCcw /> Retry
                </Button>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

function FlashcardDeck({ cards }: { cards: Flashcard[] }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const [autoAdvance, setAutoAdvance] = useState(false);
  const rail = useRef<HTMLDivElement>(null);
  const scrollTarget = useRef<{ index: number; left: number } | null>(null);
  const flipSequence = useRef<{ card: number; count: number } | null>(null);
  if (!cards.length)
    return (
      <p className="text-sm text-muted-foreground">
        No flashcards were generated. Try again with different sources.
      </p>
    );
  function move(next: number) {
    flipSequence.current = null;
    setIndex(next);
    const container = rail.current;
    const target = container?.children[next] as HTMLElement | undefined;
    if (container && target) {
      const left = Math.max(0, Math.min(target.offsetLeft, container.scrollWidth - container.clientWidth));
      scrollTarget.current = { index: next, left };
      container.scrollTo({ left, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      if (Math.abs(container.scrollLeft - left) < 2) scrollTarget.current = null;
    }
  }
  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-2 font-medium">
          <Sparkles size={15} className="text-primary" /> Flashcards
        </span>
        <span aria-live="polite">
          {index + 1} / {cards.length}
        </span>
      </div>
      <div ref={rail} aria-label="Flashcards" className="flashcard-rail relative flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3" onPointerDown={() => { scrollTarget.current = null; }} onWheel={() => { scrollTarget.current = null; flipSequence.current = null; }} onScroll={(event) => { const container = event.currentTarget; if (scrollTarget.current) { if (Math.abs(container.scrollLeft - scrollTarget.current.left) < 2) { setIndex(scrollTarget.current.index); scrollTarget.current = null; } return; } const offsets = Array.from(container.children, (child) => Math.abs((child as HTMLElement).offsetLeft - container.scrollLeft)); const nearest = offsets.indexOf(Math.min(...offsets)); if (flipSequence.current && flipSequence.current.card !== nearest) flipSequence.current = null; setIndex(nearest); }}>
        {cards.map((card, cardIndex) => (
          <button key={cardIndex} type="button" aria-label={flipped[cardIndex] ? `Showing answer: ${card.back}. Show question` : `Showing question: ${card.front}. Reveal answer`} onClick={() => { const count = flipSequence.current?.card === cardIndex ? flipSequence.current.count + 1 : 1; flipSequence.current = { card: cardIndex, count }; setFlipped((current) => ({ ...current, [cardIndex]: !current[cardIndex] })); if (autoAdvance && count >= 2) { flipSequence.current = null; if (cardIndex < cards.length - 1) move(cardIndex + 1); } }} className="flashcard group relative h-80 w-[82%] shrink-0 snap-start overflow-hidden rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-96 sm:w-[46%]" data-flipped={!!flipped[cardIndex]}>
            <span aria-hidden="true" className="flashcard-art"><span className="flashcard-orb flashcard-orb-one" /><span className="flashcard-orb flashcard-orb-two" /><span className="flashcard-lines" /></span>
            <span aria-hidden="true" className="flashcard-inner">
              <span className="flashcard-face flashcard-front"><span className="flashcard-label">Question <span>{String(cardIndex + 1).padStart(2, "0")}</span></span><span className="flashcard-text">{card.front}</span><span className="flashcard-hint">Reveal answer <span>↗</span></span></span>
              <span className="flashcard-face flashcard-back"><span className="flashcard-label">Answer <span>{String(cardIndex + 1).padStart(2, "0")}</span></span><span className="flashcard-text">{card.back}</span><span className="flashcard-hint">Back to question <span>↗</span></span></span>
            </span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-end gap-3"><label htmlFor="flashcard-auto-advance" className="text-xs text-muted-foreground">Auto-advance after two flips</label><Switch id="flashcard-auto-advance" checked={autoAdvance} onCheckedChange={(checked) => { flipSequence.current = null; setAutoAdvance(checked); }} /></div>
      <div className="mt-4 flex items-center justify-between">
        <Button
          variant="outline"
          disabled={index === 0}
          onClick={() => move(index - 1)}
        >
          <ArrowLeft /> Previous
        </Button>
        <span className="text-xs text-muted-foreground">
          Swipe or use the arrows
        </span>
        <Button
          variant="outline"
          disabled={index === cards.length - 1}
          onClick={() => move(index + 1)}
        >
          Next <ArrowRight />
        </Button>
      </div>
    </div>
  );
}

function ArtifactContent({ content }: { content: Content | null }) {
  if (!content)
    return (
      <p className="text-sm text-muted-foreground">Content is unavailable.</p>
    );
  return (
    <div className="space-y-3 text-sm leading-7">
      {content.markdown && (
        <p className="whitespace-pre-wrap">{content.markdown}</p>
      )}
      {content.items && (
        <ul className="list-disc space-y-2 pl-5">
          {content.items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      )}
      {content.cards && <FlashcardDeck cards={content.cards} />}
      {content.questions?.map((question, index) => (
        <div key={index} className="border p-4">
          <p className="font-medium">
            {index + 1}. {question.question}
          </p>
          <ol className="mt-2 list-inside list-[upper-alpha]">
            {question.options.map((option, i) => (
              <li key={i}>{option}</li>
            ))}
          </ol>
          <details className="mt-2">
            <summary className="cursor-pointer text-primary">
              Show answer
            </summary>
            <p>
              {question.options[question.correctIndex]} — {question.explanation}
            </p>
          </details>
        </div>
      ))}
    </div>
  );
}
