# Contextly

Contextly turns a PDF or a set of notes into a workspace you can ask questions about. It extracts and indexes source text, streams answers, and links citations back to the passages behind them.

**[Try the live demo](https://contextly.akashlabs.in/)** · [Production API status](https://contextly-api.akashlabs.in/health)

## Try it in a minute

1. Click **Try the demo** and sign in with Google.
2. Open your demo workspace and add **one PDF or a short text source**. Choose a PDF with selectable text, up to 10 pages, or paste up to 10,000 characters.
3. When the source is **Ready**, ask **“Summarize my sources”** or a question about a specific passage. Click a citation to open the source reader.

Each Google account gets **two demo chats**. The chat header shows the remaining allowance, and you can revisit your answers after using both chats. Demo enrollment is capped at 25 accounts.

## What I built

| Area | Implementation |
| --- | --- |
| Workspace | Next.js and TypeScript frontend with a source library, reader, conversation history, and streaming chat |
| Source processing | Express API and Inngest jobs extract text, split it into passages, and index embeddings in Pinecone |
| Grounded answers | OpenAI generates answers with source citations. The demo passes passages from its one short document directly to the model so broad prompts such as “Summarize my sources” have context |
| Authentication and usage | Better Auth with Google sign-in. PostgreSQL and Prisma persist workspace data and enforce the demo allowance across requests and sessions |
| Deployment | Vercel hosts the frontend and API. The frontend proxies API requests through the application origin for session cookies and sign-in |

This repository contains the **frontend source**. It connects to a separately deployed Express API. The hosted demo is the quickest way to try the full workflow.

## Run the frontend locally

Use Node.js 22 or newer and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3001](http://localhost:3001). To connect a running Contextly API, copy [.env.example](.env.example) to `.env.local` and set `NEXT_PUBLIC_API_URL` to its origin. The default local API origin is `http://localhost:8081`.

## Run the checks

```sh
npm test
npx playwright install chromium
npm run test:browser
npm run build
```

The browser tests use mocked API responses to exercise the frontend without production credentials.
