# Contextly frontend

A Next.js client for the existing Contextly Express API.

## Run locally

From this directory:

```sh
npm install
npm run dev
```

Open http://localhost:3001. Run the API separately from `../server` with `npm run dev` on port 8081.

Set `NEXT_PUBLIC_API_URL=http://localhost:8081` in `.env.local` if needed. Copy `.env.example` as a starting point. See [local setup and OAuth configuration](../docs/frontend-setup.md) for server origins, callback registration, and importer prerequisites.

## Checks

```sh
npm test
npx playwright install chromium
npm run test:browser
npx tsc --noEmit
npm run build
npm run lint
```

The unit and browser suites use controlled responses for repeatable frontend verification. They do not prove Google account login, PostgreSQL persistence, Cloudinary upload, Firecrawl imports, YouTube transcripts, or Inngest indexing. See [verification and remaining work](../docs/frontend-verification.md).

## Structure

- `app`: routes and layouts.
- `components/features`: authentication, workspace management, source library, and reader.
- `components/ui`: existing shared UI primitives.
- `lib/api`: cookie-based API helper, errors, domain types, scoped query keys.
- `hooks/use-workspaces.ts` and `hooks/use-sources.ts`: query hooks and processing polling.

Sources render as safe plain text, including Markdown. Open a workspace, select **Chat**, and start a conversation to ask about sources marked Ready. Answers show links to relevant sources and conversations remain available after refresh. Artifact generation and memory management are not yet exposed in the frontend.
