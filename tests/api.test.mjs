import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { api, ApiError, retryQuery } from "../lib/api/client.ts";
import { privateKey, sourceKey, processingInterval } from "../lib/api/types.ts";
import {
  validatePdf,
  validWebUrl,
  validYoutubeUrl,
} from "../lib/source-validation.ts";
import { QueryClient } from "@tanstack/react-query";
const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("API sends credentials, content type and abort signal", async () => {
  const controller = new AbortController();
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.credentials, "include");
    assert.equal(options.headers.get("content-type"), "application/json");
    assert.equal(options.signal, controller.signal);
    return Response.json({ id: "saved" });
  };
  assert.deepEqual(
    await api("/example", {
      method: "POST",
      body: "{}",
      signal: controller.signal,
    }),
    { id: "saved" },
  );
});
test("204 responses are not parsed", async () => {
  globalThis.fetch = async () => new Response(null, { status: 204 });
  assert.equal(await api("/example"), undefined);
});
test("null is a valid unauthenticated session response", async () => {
  globalThis.fetch = async () => Response.json(null);
  assert.equal(await api("/api/auth/get-session"), null);
});
test("validation errors preserve details and status", async () => {
  globalThis.fetch = async () =>
    Response.json(
      { error: "Validation failed", details: { title: ["Required"] } },
      { status: 400 },
    );
  await assert.rejects(
    api("/example"),
    (error) => error.status === 400 && error.details.title[0] === "Required",
  );
});
test("unauthorized and HTML failures retain their status without exposing HTML", async () => {
  for (const status of [401, 502]) {
    globalThis.fetch = async () =>
      new Response("<html>gateway</html>", { status });
    await assert.rejects(
      api("/example"),
      (error) =>
        error instanceof ApiError &&
        error.status === status &&
        !error.message.includes("<html>"),
    );
  }
  assert.equal(retryQuery(0, new ApiError(401, "Unauthorized")), false);
  assert.equal(retryQuery(2, new Error("offline")), false);
});
test("FormData leaves multipart boundary to the browser", async () => {
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.headers.has("content-type"), false);
    return Response.json({ id: "pdf" });
  };
  await api("/upload", { method: "POST", body: new FormData() });
});
test("private query namespaces isolate accounts and workspace sources", () => {
  assert.notDeepEqual(privateKey("a"), privateKey("b"));
  assert.notDeepEqual(sourceKey("a", "one"), sourceKey("a", "two"));
  assert.equal(processingInterval([{ status: "PROCESSING" }]), 3000);
  assert.equal(
    processingInterval([{ status: "READY" }, { status: "FAILED" }]),
    false,
  );
});
test("clearing private queries removes previous account data", async () => {
  const client = new QueryClient();
  client.setQueryData(sourceKey("a", "one"), [{ title: "Private notes" }]);
  client.setQueryData(["session"], { user: { id: "a" } });
  await client.cancelQueries({ queryKey: ["private"] });
  client.removeQueries({ queryKey: ["private"] });
  assert.equal(client.getQueryData(sourceKey("a", "one")), undefined);
  assert.equal(client.getQueryData(sourceKey("b", "one")), undefined);
  assert.ok(client.getQueryData(["session"]));
  client.clear();
});
test("PDF and URL validation rejects unsupported input", () => {
  assert.equal(
    validatePdf(new File(["pdf"], "note.pdf", { type: "application/pdf" })),
    null,
  );
  assert.match(
    validatePdf(new File(["text"], "note.txt", { type: "text/plain" })),
    /Only PDF/,
  );
  assert.match(
    validatePdf(
      new File([new Uint8Array(10 * 1024 * 1024 + 1)], "huge.pdf", {
        type: "application/pdf",
      }),
    ),
    /10 MiB/,
  );
  assert.equal(validWebUrl("javascript:alert(1)"), false);
  assert.equal(
    validYoutubeUrl("https://youtube.com.attacker.test/watch?v=123"),
    false,
  );
  assert.equal(
    validYoutubeUrl("https://www.youtube.com/watch?v=abcdefghijk"),
    true,
  );
});
