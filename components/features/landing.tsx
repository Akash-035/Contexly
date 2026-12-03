"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  FileText,
  Globe,
  MessageCircle,
  Play,
  Plus,
  Sparkles,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19">
      <path
        fill="#4285F4"
        d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-1.99 3.02v2.51h3.23c1.89-1.74 2.98-4.3 2.98-7.36Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.23-2.51c-.9.6-2.04.96-3.39.96-2.6 0-4.8-1.76-5.59-4.12H3.07v2.59A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.41 13.92a6 6 0 0 1 0-3.84V7.49H3.07a10 10 0 0 0 0 9.02l3.34-2.59Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.96c1.47 0 2.79.51 3.82 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.49l3.34 2.59A6 6 0 0 1 12 5.96Z"
      />
    </svg>
  );
}
export function Landing() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function signIn() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: `${location.origin}/workspaces`,
        errorCallbackURL: `${location.origin}/sign-in?error=auth`,
      });
      if (result.error)
        throw new Error(
          result.error.message ||
            "Google sign-in could not start. Please try again.",
        );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not connect. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }
  const googleButton = (label = "Start with Google") => (
    <button
      className="lp-google"
      disabled={pending}
      onClick={() => void signIn()}
    >
      <GoogleMark />
      {pending ? "Connecting…" : label}
      <ArrowRight size={17} />
    </button>
  );
  return (
    <div className="landing">
      <header className="lp-nav">
        <Link href="/" aria-label="Contextly home" className="lp-brand">
          <BookOpen size={23} strokeWidth={1.7} />
          contextly<span>.</span>
        </Link>
        <nav aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#your-workspace">The workspace</a>
        </nav>
        <Link href="/workspaces" className="lp-nav-action">
          Open workspace <ArrowRight size={15} />
        </Link>
      </header>
      <main>
        <section className="lp-hero">
          <div className="lp-hero-copy">
            <p className="lp-eyebrow">
              <span /> PRIVATE BETA · BY INVITATION
            </p>
            <h1>
              contextly<span>.</span>
            </h1>
            <h2>
              Less scattered.
              <br />
              More <em>connected.</em>
            </h2>
            <p className="lp-description">
              Your PDFs, videos, links, and notes. One thoughtful workspace to
              connect the dots — with AI that reads along.
            </p>
            <div className="lp-actions">
              {googleButton()}
              <a className="lp-text-link" href="#how-it-works">
                Take a look <ArrowDown size={16} />
              </a>
            </div>
            <p className="lp-small">
              Invited members only. Sign in with your invited Google account.
            </p>
            {error && (
              <p className="lp-error" role="alert">
                {error}
              </p>
            )}
          </div>
          <div
            className="lp-art"
            role="img"
            aria-label="An illustrated notebook connecting documents, videos and ideas into a learning workspace"
          >
            <div className="lp-orbit lp-orbit-one" />
            <div className="lp-orbit lp-orbit-two" />
            <div className="lp-paper lp-back-paper" />
            <div className="lp-notebook">
              <div className="lp-binding" />
              <div className="lp-notebook-top">
                <BookOpen size={22} />
                <span>THE CURIOSITY COLLECTION</span>
              </div>
              <p>
                Everything starts
                <br />
                with a <em>question.</em>
              </p>
              <div className="lp-note-lines" />
              <div className="lp-notebook-bottom">
                <span>Ideas worth keeping.</span>
                <Sparkles size={20} />
              </div>
            </div>
            <div className="lp-source lp-source-pdf">
              <FileText size={19} />
              <span>
                That paper you saved<small>PDF · Ready to explore</small>
              </span>
            </div>
            <div className="lp-source lp-source-video">
              <Play size={19} />
              <span>
                One more rabbit hole<small>YouTube · Connected</small>
              </span>
            </div>
            <div className="lp-sticky">
              <Sparkles size={19} />
              <p>
                Oh, now
                <br />
                it makes sense.
              </p>
              <span>the best kind of moment ↗</span>
            </div>
            <span className="lp-art-caption">A home for your next “aha.”</span>
          </div>
          <div className="lp-hero-bottom">
            <span>MADE FOR THE ENDLESSLY CURIOUS</span>
            <span>
              Scroll to connect the dots <ArrowDown size={13} />
            </span>
          </div>
        </section>
        <section className="lp-formats" aria-label="Supported sources">
          <span>Bring what sparks your curiosity.</span>
          <div>
            <span>
              <FileText />
              PDFs & documents
            </span>
            <span>
              <Play />
              YouTube videos
            </span>
            <span>
              <Globe />
              Web pages
            </span>
            <span>
              <BookOpen />
              Your own notes
            </span>
          </div>
        </section>
        <section className="lp-workflow" id="how-it-works">
          <div className="lp-section-heading">
            <p className="lp-eyebrow">FROM INFORMATION TO UNDERSTANDING</p>
            <h2>
              A calmer way
              <br />
              to go <em>deeper.</em>
            </h2>
            <p>
              Less tab-hopping. More time with the ideas that matter to you.
            </p>
          </div>
          <div className="lp-steps">
            {[
              {
                n: "01",
                icon: Plus,
                title: "Gather your world.",
                text: "Drop in a paper, paste a link, or save your notes. Keep everything around a topic together.",
              },
              {
                n: "02",
                icon: MessageCircle,
                title: "Ask better questions.",
                text: "Chat with your ready sources. Follow citations back to the original and see where an answer comes from.",
              },
              {
                n: "03",
                icon: Sparkles,
                title: "Make it stay with you.",
                text: "Turn your material into learning tools. Revisit conversations and pick up where your curiosity left off.",
              },
            ].map(({ n, icon: Icon, title, text }) => (
              <article key={n}>
                <span className="lp-step-number">{n}</span>
                <Icon size={23} strokeWidth={1.4} />
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="lp-product" id="your-workspace">
          <div className="lp-product-copy">
            <p className="lp-eyebrow">YOUR THINKING, WITH MORE CONTEXT</p>
            <h2>
              Not just saved.
              <br />
              <em>Understood.</em>
            </h2>
            <p>
              A place for the whole learning journey, from the first interesting
              link to the moment it all clicks.
            </p>
            <Link href="/workspaces" className="lp-text-link">
              Find your focus <ArrowRight size={17} />
            </Link>
          </div>
          <div
            className="lp-preview"
            aria-label="Illustrative workspace preview"
          >
            <div className="lp-preview-bar">
              <i />
              <i />
              <i />
              <span>My learning workspace</span>
            </div>
            <div className="lp-preview-content">
              <aside>
                <BookOpen size={21} />
                <strong>Learning, connected</strong>
                <span>YOUR SOURCES</span>
                <p>
                  <FileText size={14} /> The science of learning
                </p>
                <p>
                  <Globe size={14} /> A curious mind
                </p>
                <p>
                  <Play size={14} /> Remember more
                </p>
                <small>3 sources · one bigger picture</small>
              </aside>
              <div className="lp-preview-chat">
                <span className="lp-preview-label">
                  AN EXAMPLE CONVERSATION
                </span>
                <p className="lp-question">How do these ideas connect?</p>
                <Sparkles size={21} />
                <p>
                  They share a simple idea: learning becomes more meaningful
                  when we connect new information to what we already know.
                </p>
                <div className="lp-citation">
                  <FileText size={12} /> The science of learning ↗
                </div>
                <div className="lp-preview-input">
                  Ask your next question… <ArrowRight size={15} />
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="lp-final">
          <BookOpen size={30} strokeWidth={1.3} />
          <p className="lp-eyebrow">A SMALL SPACE FOR CURIOUS MINDS</p>
          <h2>
            Stay curious.
            <br />
            <em>We’ll keep the context.</em>
          </h2>
          {googleButton("Find your space with Google")}
          {error && (
            <p className="lp-error" role="alert">
              {error}
            </p>
          )}
        </section>
      </main>
      <footer className="lp-footer">
        <Link href="/" className="lp-brand">
          contextly<span>.</span>
        </Link>
        <p>A little clarity. A lot to discover.</p>
        <a href="#how-it-works">Back to the ideas ↑</a>
      </footer>
    </div>
  );
}
