import { test, expect, type Page } from "@playwright/test";

const workspace = {
  id: "study",
  title: "Learning systems",
  description: "Notes on how we learn",
  createdAt: "2026-10-22T00:00:00Z",
  updatedAt: "2026-10-22T00:00:00Z",
  icon: null,
  accentColor: null,
  defaultModel: "gpt-4o-mini",
  _count: { sources: 3, conversations: 2 },
  readySourceCount: 1,
};
const source = {
  id: "notes",
  workspaceId: "study",
  title: "Reading notes",
  type: "TEXT",
  status: "READY",
  content: "A useful idea.\n<script>window.sourceExecuted = true</script>",
  url: null,
  metadata: {},
  createdAt: workspace.createdAt,
  updatedAt: workspace.updatedAt,
};
type Options = {
  signedIn?: boolean;
  empty?: boolean;
  listError?: boolean;
  missing?: boolean;
  sources?: (typeof source)[];
  failImport?: boolean;
  failDelete?: boolean;
  failSignOut?: boolean;
};
async function mockApi(page: Page, options: Options = {}) {
  let signedIn = options.signedIn !== false;
  let workspaces = options.empty ? [] : [workspace];
  let sources = options.sources ?? [source];
  let conversations: { id: string; title: string | null; updatedAt: string }[] =
    [];
  const chatMessages: {
    id: string;
    role: string;
    content: string;
    citations: unknown;
  }[] = [];
  const calls: string[] = [];
  await page.route("http://localhost:8081/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    calls.push(`${request.method()} ${path}`);
    const headers = {
      "access-control-allow-origin": "http://localhost:3001",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": "content-type",
      "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
    };
    const reply = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        headers,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    if (request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    if (path.endsWith("/get-session"))
      return reply(
        signedIn
          ? {
              user: {
                id: "test-user",
                name: "Reader",
                email: "reader@example.test",
              },
            }
          : null,
      );
    if (path.endsWith("/sign-out")) {
      if (options.failSignOut)
        return reply({ error: "Sign-out unavailable" }, 500);
      signedIn = false;
      return reply({ success: true });
    }
    if (path.endsWith("/sign-in/social"))
      return reply(
        {
          error: "Google connection failed",
          message: "Google connection failed",
        },
        400,
      );
    if (path === "/api/workspaces") {
      if (options.listError)
        return reply({ error: "Workspace service unavailable" }, 400);
      if (request.method() === "POST") {
        const body = request.postDataJSON();
        const saved = { ...workspace, ...body };
        workspaces = [saved];
        return reply(saved, 201);
      }
      return reply(workspaces);
    }
    if (path === "/api/workspaces/study") {
      if (options.missing) return reply({ error: "Workspace not found" }, 404);
      if (request.method() === "PATCH") {
        workspaces = [{ ...workspace, ...request.postDataJSON() }];
        return reply(workspaces[0]);
      }
      if (request.method() === "DELETE") {
        workspaces = [];
        return route.fulfill({ status: 204, headers });
      }
      return reply(workspaces[0] || workspace);
    }
    if (path === "/api/workspaces/study/conversations") {
      if (request.method() === "POST") {
        const conversation = {
          id: "conversation-1",
          title: null,
          updatedAt: workspace.updatedAt,
        };
        conversations = [conversation];
        return reply(conversation, 201);
      }
      return reply(conversations);
    }
    if (path === "/api/workspaces/study/conversations/conversation-1/messages")
      return reply(chatMessages);
    if (path === "/api/workspaces/study/chat") {
      const body = request.postDataJSON();
      const text = body.messages.at(-1).parts[0].text;
      const answer = "Your source contains a useful idea. [1]";
      const citations = [
        {
          sourceId: "notes",
          sourceTitle: "Reading notes",
          excerpt: "A useful idea.",
        },
      ];
      chatMessages.push({
        id: `user-${chatMessages.length}`,
        role: "USER",
        content: text,
        citations: null,
      });
      chatMessages.push({
        id: `assistant-${chatMessages.length}`,
        role: "ASSISTANT",
        content: answer,
        citations,
      });
      conversations = [
        { id: "conversation-1", title: text, updatedAt: workspace.updatedAt },
      ];
      const chunks = [
        { type: "start", messageId: `response-${chatMessages.length}` },
        { type: "data-citations", data: citations, transient: true },
        { type: "text-start", id: "text-1" },
        { type: "text-delta", id: "text-1", delta: answer },
        { type: "text-end", id: "text-1" },
        { type: "finish" },
      ];
      return route.fulfill({
        status: 200,
        headers: {
          ...headers,
          "content-type": "text/event-stream",
          "x-vercel-ai-ui-message-stream": "v1",
        },
        body:
          chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("") +
          "data: [DONE]\n\n",
      });
    }
    if (path.endsWith("/bulk-delete")) {
      const ids: string[] = request.postDataJSON().sourceIds;
      sources = sources.filter((item) =>
        options.failDelete ? item.id !== ids[0] : !ids.includes(item.id),
      );
      return options.failDelete
        ? reply({ error: "Partial deletion failed" }, 400)
        : route.fulfill({ status: 204, headers });
    }
    if (path === "/api/workspaces/study/sources") {
      if (request.method() === "POST") {
        if (options.failImport)
          return reply({ error: "Could not enqueue source" }, 400);
        const saved = {
          ...source,
          ...request.postDataJSON(),
          id: "new-source",
          status: "PENDING",
        };
        sources = [...sources, saved];
        return reply(saved, 201);
      }
      return reply(
        sources.filter(
          (item) =>
            (!url.searchParams.get("q") ||
              (item.title + item.content)
                .toLowerCase()
                .includes(url.searchParams.get("q")!.toLowerCase())) &&
            (!url.searchParams.get("type") ||
              item.type === url.searchParams.get("type")) &&
            (!url.searchParams.get("status") ||
              item.status === url.searchParams.get("status")),
        ),
      );
    }
    if (path.includes("/sources/import/") || path.endsWith("/upload")) {
      if (options.failImport)
        return reply({ error: "Import unavailable" }, 400);
      const saved = {
        ...source,
        id: "imported",
        title: "Imported source",
        status: "PENDING",
      };
      sources.push(saved);
      return reply(saved, 201);
    }
    if (path.includes("/sources/")) {
      const id = path.split("/").at(-1);
      const found = sources.find((item) => item.id === id);
      if (!found) return reply({ error: "Source not found" }, 404);
      if (request.method() === "DELETE") {
        if (options.failDelete) return reply({ error: "Deletion failed" }, 400);
        sources = sources.filter((item) => item.id !== id);
        return route.fulfill({ status: 204, headers });
      }
      return reply(found);
    }
    return reply({ error: "Unexpected endpoint" }, 404);
  });
  return calls;
}

test("unauthenticated deep link shows sign-in without private content", async ({
  page,
}) => {
  await mockApi(page, { signedIn: false });
  await page.goto("/workspaces/study");
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();
  await expect(page.getByText("Learning systems", { exact: true })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toBeVisible();
});
test("session network failure offers retry rather than sign-in", async ({
  page,
}) => {
  await page.route("http://localhost:8081/**", (route) => route.abort());
  await page.goto("/workspaces");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible({
    timeout: 15000,
  });
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toHaveCount(0);
});
test("workspace overview shows compact statistics in a row", async ({ page }) => {
  await mockApi(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/workspaces");
  const overview = page.getByRole("region", { name: "Your library at a glance" });
  await expect(overview).toContainText("Workspaces");
  await expect(overview).toContainText("Sources");
  await expect(overview).toContainText("Ready to ask");
  await expect(overview).toContainText("Conversations");
  const tiles = overview.locator(":scope > div");
  await expect(tiles.nth(1)).toHaveText("3Sources");
  await expect(tiles.nth(2)).toHaveText("1Ready to ask");
  await expect(tiles.nth(3)).toHaveText("2Conversations");
  const first = await tiles.nth(0).boundingBox();
  const second = await tiles.nth(1).boundingBox();
  expect(first).not.toBeNull();
  expect(second).not.toBeNull();
  expect(first!.height).toBeLessThan(first!.width);
  expect(first!.y).toBe(second!.y);
});
test("workspace search, settings and learning materials", async ({ page }) => {
  await mockApi(page);
  let material: unknown = null;
  await page.route("http://localhost:8081/api/workspaces/study/artifacts", async (route) => {
    const headers = { "access-control-allow-origin": "http://localhost:3001", "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,OPTIONS" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (route.request().method() === "POST") {
      expect(route.request().postDataJSON()).toEqual({ type: "SUMMARY", sourceIds: ["notes"] });
      material = { id: "a1", title: "My summary", type: "SUMMARY", status: "READY", content: { markdown: "A useful summary." }, metadata: null };
      return route.fulfill({ status: 201, headers, json: material });
    }
    return route.fulfill({ headers, json: material ? [material] : [] });
  });
  await page.goto("/workspaces");
  await page.getByLabel("Search workspaces").fill("missing");
  await expect(page.getByText("No matching workspaces")).toBeVisible();
  await page.getByLabel("Search workspaces").fill("");
  await page.getByRole("link", { name: /Learning systems/ }).click();
  await page.getByRole("button", { name: "Learning tools" }).click();
  await page.getByRole("checkbox", { name: "Reading notes", exact: true }).check();
  await page.getByRole("button", { name: "Generate summary" }).click();
  await expect(page.getByText("A useful summary.")).toBeVisible();
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByText("reader@example.test")).toBeVisible();
});
test("flashcards show a deck and keep failures separate with retry", async ({ page }) => {
  await mockApi(page);
  const materials: Record<string, unknown>[] = [];
  let attempts = 0;
  await page.route("http://localhost:8081/api/workspaces/study/artifacts", async (route) => {
    const headers = { "access-control-allow-origin": "http://localhost:3001", "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,OPTIONS" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (route.request().method() === "POST") {
      expect(route.request().postDataJSON()).toEqual({ type: "FLASHCARDS", sourceIds: ["notes"] });
      attempts++;
      const item = { id: `deck-${attempts}`, title: `Flashcards ${attempts}`, type: "FLASHCARDS", sourceIds: ["notes"], status: attempts === 1 ? "FAILED" : "READY", content: attempts === 1 ? null : { cards: [{ front: "First question?", back: "First answer" }, { front: "Second question?", back: "Second answer" }] }, metadata: attempts === 1 ? { processingError: "Generation failed" } : null };
      materials.unshift(item);
      return route.fulfill({ status: 201, headers, json: item });
    }
    return route.fulfill({ headers, json: materials });
  });
  await page.goto("/workspaces/study");
  await page.getByRole("button", { name: "Learning tools" }).click();
  await page.getByRole("combobox", { name: "Tool" }).selectOption("FLASHCARDS");
  await page.getByRole("checkbox", { name: "Reading notes", exact: true }).check();
  await page.getByRole("button", { name: "Generate flashcards" }).click();
  await expect(page.getByRole("article", { name: "Generated material" }).getByRole("alert")).toContainText("Generation failed");
  await expect(page.getByText("Failed attempts (1)")).toBeVisible();
  await page.getByRole("article", { name: "Generated material" }).getByRole("button", { name: "Try again" }).click();
  const card = page.getByRole("button", { name: /Showing question: First question/ });
  await expect(card).toContainText("First question?");
  await card.click();
  await expect(page.getByRole("button", { name: /Showing answer: First answer/ })).toContainText("First answer");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("button", { name: /Showing question: Second question/ })).toContainText("Second question?");
  await expect(page.getByText("2 / 2", { exact: true })).toBeVisible();
  const rail = page.getByLabel("Flashcards", { exact: true });
  await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBeGreaterThan(20);
  await page.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(page.getByText("1 / 2", { exact: true })).toBeVisible();
  await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBeLessThan(2);
  const autoAdvance = page.getByRole("switch", { name: "Auto-advance after two flips" });
  await expect(autoAdvance).not.toBeChecked();
  await page.getByRole("button", { name: /Showing answer: First answer/ }).click();
  await expect(page.getByText("1 / 2", { exact: true })).toBeVisible();
  await autoAdvance.check();
  await page.getByRole("button", { name: /Showing question: First question/ }).click();
  await page.getByRole("button", { name: /Showing question: Second question/ }).click();
  await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBeLessThan(2);
  await expect(page.getByText("1 / 2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Showing answer: First answer/ }).click();
  await expect(page.getByText("1 / 2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Showing question: First question/ }).click();
  await expect(page.getByText("2 / 2", { exact: true })).toBeVisible();
  await expect.poll(() => rail.evaluate((element) => element.scrollLeft)).toBeGreaterThan(20);
  await page.getByRole("button", { name: /Showing answer: Second answer/ }).click();
  await page.getByRole("button", { name: /Showing question: Second question/ }).click();
  await expect(page.getByText("2 / 2", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
  await expect(page.getByText("Failed attempts (1)")).toBeVisible();
  await page.getByText("Failed attempts (1)").click();
  await expect(page.getByRole("button", { name: "Retry", exact: true })).toBeVisible();
});
test("empty list creates persisted workspace and text source", async ({
  page,
}) => {
  await mockApi(page, { empty: true, sources: [] });
  await page.goto("/workspaces");
  await expect(page.getByText("Your next idea starts here")).toBeVisible();
  await page
    .getByRole("button", { name: "Create workspace", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title", { exact: true }).fill("Learning systems");
  await dialog
    .getByRole("button", { name: "Create workspace", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Learning systems" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add source", exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill("My first notes");
  await page.getByLabel("Content", { exact: true }).fill("A useful idea.");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add source", exact: true })
    .click();
  await expect(page.getByTestId("source-content")).toHaveText("A useful idea.");
  await expect(
    page.getByText("Your source is saved.", { exact: false }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "My first notes" }),
  ).toBeVisible();
});
test("library reading is safe, filters work, selection follows browser history", async ({
  page,
}) => {
  const calls = await mockApi(page, {
    sources: [
      source,
      {
        ...source,
        id: "second",
        title: "Second reading",
        content: "Second idea",
      },
    ],
  });
  await page.goto("/workspaces/study?source=notes");
  await expect(page.getByTestId("source-content")).toContainText("<script>");
  expect(await page.evaluate(() => "sourceExecuted" in window)).toBe(false);
  await page
    .getByRole("textbox", { name: "Search sources" })
    .fill("no-such-title");
  await expect(page.getByText("No matching sources")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page
    .getByRole("combobox", { name: "Filter source type" })
    .selectOption("PDF");
  await expect(page.getByText("No matching sources")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(
    page.getByRole("button", { name: /Reading notes Text/ }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Filter source status" })
    .selectOption("FAILED");
  await expect(page.getByText("No matching sources")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByRole("button", { name: /Second reading Text/ }).click();
  await expect(page.getByTestId("source-content")).toHaveText("Second idea");
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Reading notes", exact: true }),
  ).toBeVisible();
  await page.goForward();
  await expect(page.getByTestId("source-content")).toHaveText("Second idea");
  expect(calls.some((call) => /artifact|memory/.test(call))).toBe(false);
});
test("import failure keeps draft and rejects invalid PDF", async ({ page }) => {
  await mockApi(page, { failImport: true });
  await page.goto("/workspaces/study");
  await page.getByRole("button", { name: "Add source", exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill("Keep this draft");
  await page
    .getByLabel("Content", { exact: true })
    .fill("Do not lose my notes");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add source", exact: true })
    .click();
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toContainText("Could not enqueue source");
  await expect(page.getByLabel("Content", { exact: true })).toHaveValue(
    "Do not lose my notes",
  );
  await page.getByLabel("Source type", { exact: true }).selectOption("PDF");
  await page.getByLabel("PDF document · up to 10 MiB").setInputFiles({
    name: "bad.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("bad"),
  });
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toContainText("Only PDF");
  await expect(
    page
      .getByRole("dialog")
      .getByRole("button", { name: "Add source", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Source type", { exact: true }).selectOption("WEBSITE");
  await page.getByLabel("Website URL").fill("https://example.test/article");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add source", exact: true })
    .click();
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toContainText("Import unavailable");
  await expect(page.getByLabel("Website URL")).toHaveValue(
    "https://example.test/article",
  );
});
test("delete confirmation cancels and clears selected reader on success", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/workspaces/study?source=notes");
  await page
    .getByRole("button", { name: "Delete source", exact: true })
    .click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByTestId("source-content")).toBeVisible();
  await page
    .getByRole("button", { name: "Delete source", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.getByText("A little space to think")).toBeVisible();
  await expect(page.getByText("No sources yet")).toBeVisible();
});
test("source menu confirms deletion and keeps the source on failure", async ({ page }) => {
  await mockApi(page, { failDelete: true });
  await page.goto("/workspaces/study?source=notes");
  await page.getByRole("button", { name: "Manage Reading notes" }).click();
  await page.getByRole("menuitem", { name: "Delete source" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Deletion failed");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("button", { name: /Reading notes Text/ })).toBeVisible();
});
test("source menu deletes the selected source", async ({ page }) => {
  await mockApi(page);
  await page.goto("/workspaces/study?source=notes");
  await page.getByRole("button", { name: "Manage Reading notes" }).click();
  await page.getByRole("menuitem", { name: "Delete source" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.getByText("No sources yet")).toBeVisible();
  await expect(page.getByText("A little space to think")).toBeVisible();
});
test("workspace edit, delete and sign-out failure remain recoverable", async ({
  page,
}) => {
  await mockApi(page, { failSignOut: true });
  await page.goto("/workspaces/study");
  await page.getByRole("button", { name: "Edit workspace" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Revised title");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(
    page.getByRole("heading", { name: "Revised title" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Revised title" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toContainText("Sign-out failed");
  await expect(
    page.getByRole("heading", { name: "Revised title" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Delete workspace", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.getByText("Your next idea starts here")).toBeVisible();
});
test("missing workspace and failed source are explicit", async ({ page }) => {
  await mockApi(page, { missing: true });
  await page.goto("/workspaces/study");
  await expect(page.getByText("Workspace unavailable")).toBeVisible();
});
test("mobile drawer works, returns focus, no page overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await mockApi(page);
  await page.goto("/workspaces/study");
  await page.getByRole("button", { name: "Browse sources" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Browse sources" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Browse sources" }).click();
  await page.getByRole("button", { name: /Reading notes Text/ }).click();
  await expect(page.getByTestId("source-content")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Learning systems", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/workspace-mobile.png",
    fullPage: true,
  });
});
test("session expiry clears the private screen and sign-out succeeds", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/workspaces/study?source=notes");
  await expect(page.getByTestId("source-content")).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();
  await expect(page.getByTestId("source-content")).toHaveCount(0);
});

test("an HTTP 401 immediately removes private data", async ({ page }) => {
  await mockApi(page);
  await page.goto("/workspaces/study?source=notes");
  await expect(page.getByTestId("source-content")).toBeVisible();
  await page.route(
    "http://localhost:8081/api/workspaces/study/sources?*",
    (route) =>
      route.fulfill({
        status: 401,
        contentType: "application/json",
        headers: {
          "access-control-allow-origin": "http://localhost:3001",
          "access-control-allow-credentials": "true",
        },
        body: '{"error":"Unauthorized"}',
      }),
  );
  // Session refresh must agree with the expired server session.
  await page.route("http://localhost:8081/api/auth/get-session", (route) =>
    route.fulfill({
      contentType: "application/json",
      headers: {
        "access-control-allow-origin": "http://localhost:3001",
        "access-control-allow-credentials": "true",
      },
      body: "null",
    }),
  );
  await page
    .getByRole("textbox", { name: "Search sources" })
    .fill("trigger-expiry");
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();
  await expect(page.getByTestId("source-content")).toHaveCount(0);
});

test("processing advances to ready then stops polling", async ({ page }) => {
  await mockApi(page);
  let status = "PROCESSING";
  let reads = 0;
  await page.route(
    "http://localhost:8081/api/workspaces/study/sources**",
    (route) => {
      reads++;
      return route.fulfill({
        contentType: "application/json",
        headers: {
          "access-control-allow-origin": "http://localhost:3001",
          "access-control-allow-credentials": "true",
        },
        body: JSON.stringify(
          route.request().url().includes("/notes")
            ? { ...source, status }
            : [{ ...source, status }],
        ),
      });
    },
  );
  await page.goto("/workspaces/study?source=notes");
  await expect(
    page.getByText("Your source is saved.", { exact: false }),
  ).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    window.dispatchEvent(new Event("visibilitychange"));
  });
  const hiddenReads = reads;
  await page.waitForTimeout(3500);
  expect(reads).toBe(hiddenReads);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    window.dispatchEvent(new Event("visibilitychange"));
  });
  status = "READY";
  await expect(
    page.getByRole("article").getByText("Ready", { exact: true }),
  ).toBeVisible({ timeout: 10000 });
  const terminalReads = reads;
  await page.waitForTimeout(3500);
  expect(reads).toBe(terminalReads);
  await page.screenshot({
    path: "test-results/workspace-desktop.png",
    fullPage: true,
  });
});

test("failed source displays failure and reads available content", async ({
  page,
}) => {
  await mockApi(page, {
    sources: [
      {
        ...source,
        status: "FAILED",
        metadata: { processingError: "Index unavailable" },
      },
    ] as unknown as (typeof source)[],
  });
  await page.goto("/workspaces/study?source=notes");
  await expect(
    page.getByText("Processing failed", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Index unavailable")).toBeVisible();
  await expect(page.getByTestId("source-content")).toBeVisible();
  await expect(page.getByRole("button", { name: /reprocess/i })).toHaveCount(0);
});

test("PDF and YouTube submit dedicated import requests", async ({ page }) => {
  const calls = await mockApi(page);
  await page.goto("/workspaces/study");
  await page.getByRole("button", { name: "Add source", exact: true }).click();
  await page.getByLabel("Source type", { exact: true }).selectOption("PDF");
  await page.getByLabel("PDF document · up to 10 MiB").setInputFiles({
    name: "note.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF test fixture"),
  });
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add source", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Imported source" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(calls).toContain("POST /api/workspaces/study/sources/upload");
  await page.getByRole("button", { name: "Add source", exact: true }).click();
  await page.getByLabel("Source type", { exact: true }).selectOption("YOUTUBE");
  await page.getByLabel("YouTube URL").fill("https://youtu.be/abcdefghijk");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add source", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(calls).toContain("POST /api/workspaces/study/sources/import/youtube");
});

test("workspace list error differs from empty state and dark theme works", async ({
  page,
}) => {
  await mockApi(page, { listError: true });
  await page.goto("/workspaces");
  await expect(page.getByText("Workspace service unavailable")).toBeVisible();
  await expect(page.getByText("Your next idea starts here")).toHaveCount(0);
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await page.getByRole("menuitem", { name: "Dark", exact: true }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  const contrast = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d")!;
    const luminance = (color: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const rgb = [...ctx.getImageData(0, 0, 1, 1).data]
        .slice(0, 3)
        .map((v) => {
          const n = v / 255;
          return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
        });
      return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    };
    const text = getComputedStyle(
      document.querySelector("main .text-primary")!,
    ).color;
    const background = getComputedStyle(document.body).backgroundColor;
    const a = luminance(text),
      b = luminance(background);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
  await page.screenshot({
    path: "test-results/workspaces-dark.png",
    fullPage: true,
  });
});

test("workspace forms keep drafts after failed save and delete", async ({
  page,
}) => {
  await mockApi(page, { empty: true });
  let failSave = true;
  let creates = 0;
  await page.route("http://localhost:8081/api/workspaces", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    creates++;
    if (!failSave) return route.fallback();
    return route.fulfill({
      status: 400,
      contentType: "application/json",
      headers: {
        "access-control-allow-origin": "http://localhost:3001",
        "access-control-allow-credentials": "true",
      },
      body: JSON.stringify({ error: "Save failed" }),
    });
  });
  await page.goto("/workspaces");
  await page
    .getByRole("button", { name: "Create workspace", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title", { exact: true }).fill("   ");
  await expect(
    dialog.getByRole("button", { name: "Create workspace", exact: true }),
  ).toBeDisabled();
  await dialog
    .getByLabel("Title", { exact: true })
    .fill("My preserved workspace");
  await dialog
    .getByRole("button", { name: "Create workspace", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText("Save failed");
  await expect(dialog.getByLabel("Title", { exact: true })).toHaveValue(
    "My preserved workspace",
  );
  expect(creates).toBe(1);
  failSave = false;
  await dialog
    .getByRole("button", { name: "Create workspace", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "My preserved workspace" }),
  ).toBeVisible();
  await page.route(
    "http://localhost:8081/api/workspaces/study",
    async (route) => {
      if (route.request().method() === "GET") return route.fallback();
      return route.fulfill({
        status: 400,
        contentType: "application/json",
        headers: {
          "access-control-allow-origin": "http://localhost:3001",
          "access-control-allow-credentials": "true",
        },
        body: JSON.stringify({ error: "Workspace change failed" }),
      });
    },
  );
  await page.getByRole("button", { name: "Edit workspace" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Unsaved title");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "Workspace change failed",
  );
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "Unsaved title",
  );
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete workspace", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "Workspace change failed",
  );
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "My preserved workspace" }),
  ).toBeVisible();
});

test("source status network failure stops polling and retries visibly", async ({
  page,
}) => {
  await mockApi(page);
  let fail = true;
  let reads = 0;
  await page.route(
    "http://localhost:8081/api/workspaces/study/sources?*",
    (route) => {
      reads++;
      return route.fulfill({
        status: fail ? 400 : 200,
        contentType: "application/json",
        headers: {
          "access-control-allow-origin": "http://localhost:3001",
          "access-control-allow-credentials": "true",
        },
        body: JSON.stringify(
          fail ? { error: "Source service unavailable" } : [source],
        ),
      });
    },
  );
  await page.goto("/workspaces/study");
  await expect(page.getByText("Source service unavailable")).toBeVisible();
  const failedReads = reads;
  await page.waitForTimeout(3500);
  expect(reads).toBe(failedReads);
  fail = false;
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Reading notes Text/ }),
  ).toBeVisible();
});

test("chat scrolls messages without an empty page scroll", async ({ page }) => {
  await mockApi(page);
  for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 800 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/workspaces/study");
    if (viewport.width === 1440) await page.getByRole("button", { name: "Start a chat" }).click();
    const input = page.getByRole("textbox", { name: "Message" });
    await input.fill(Array.from({ length: 50 }, (_, index) => `Line ${index}: some long chat content`).join("\n"));
    await page.getByRole("button", { name: "Send message" }).click();
    const messages = page.locator('[aria-label="Workspace chat"] [aria-live="polite"]').first();
    await expect.poll(() => messages.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeGreaterThan(100);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1);
    await expect(input).toBeInViewport();
  }
});
test("chat streams answers, links sources, and restores conversation on reload", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/workspaces/study");
  await page.getByRole("button", { name: "Start a chat" }).click();
  const question = page.getByRole("textbox", { name: "Message" });
  await question.fill("What is in my notes?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(
    page.getByText("Your source contains a useful idea. [1]", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "[1] Reading notes" }),
  ).toBeVisible();
  await question.fill("Tell me more");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(
    page.locator("article").getByText("Tell me more", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Your source contains a useful idea. [1]", { exact: true }),
  ).toHaveCount(2);
  await page.reload();
  await expect(
    page.locator("article").getByText("Tell me more", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "[1] Reading notes" }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "[1] Reading notes" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Reading notes", exact: true }),
  ).toBeVisible();
  const history = page.getByRole("region", { name: "Conversation history" });
  await expect(history).toBeVisible();
  await history.getByRole("button", { name: "Tell me more", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Message" })).toBeVisible();
});

test("workspace accents persist and cards wrap responsively", async ({ page }) => {
  await mockApi(page);
  const items = [{ ...workspace }];
  let savedAccent = "";
  await page.route("http://localhost:8081/api/workspaces", async route => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    const headers = { "access-control-allow-origin": "http://localhost:3001", "access-control-allow-credentials": "true", "content-type": "application/json" };
    if (route.request().method() === "POST") {
      const input = route.request().postDataJSON();
      savedAccent = input.accentColor;
      const saved = { ...workspace, ...input, id: "second" };
      items.push(saved);
      return route.fulfill({ status: 201, headers, body: JSON.stringify(saved) });
    }
    return route.fulfill({ status: 200, headers, body: JSON.stringify(items) });
  });
  await page.goto("/workspaces");
  await page.getByRole("button", { name: "Create workspace", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await page.screenshot({ path: "test-results/workspace-accent-picker.png" });
  await expect(dialog.getByRole("radio", { name: "Green accent" })).toBeChecked();
  await dialog.getByRole("radio", { name: "Blue accent" }).check();
  await expect(dialog.getByRole("radio", { name: "Blue accent" })).toBeChecked();
  await dialog.getByLabel("Title", { exact: true }).fill("Blue workspace");
  await dialog.getByRole("button", { name: "Create workspace", exact: true }).click();
  await expect.poll(() => savedAccent).toBe("#5DA9FA");
  await page.goto("/workspaces");
  const first = page.getByRole("link", { name: /Learning systems/ });
  const second = page.getByRole("link", { name: /Blue workspace/ });
  await expect(second).toBeVisible();
  await expect(second.locator('span[aria-hidden="true"]')).toHaveCSS("background-color", "rgb(93, 169, 250)");
  const firstBox = await first.boundingBox();
  const secondBox = await second.boundingBox();
  expect(firstBox && secondBox && firstBox.y === secondBox.y && secondBox.x > firstBox.x).toBeTruthy();
  await page.screenshot({ path: "test-results/workspace-grid.png" });
  await page.reload();
  await expect(second.locator('span[aria-hidden="true"]')).toHaveCSS("background-color", "rgb(93, 169, 250)");
  await page.setViewportSize({ width: 375, height: 812 });
  const mobileFirst = await first.boundingBox();
  const mobileSecond = await second.boundingBox();
  expect(mobileFirst && mobileSecond && mobileSecond.y > mobileFirst.y).toBeTruthy();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
