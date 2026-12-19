import assert from "node:assert/strict";
import test from "node:test";
import { createProjectAuthClient, createStorageClient } from "../dist/index.js";

const ok = (data) =>
  new Response(JSON.stringify({ success: true, data }), { status: 200 });

test("builds safe table filters and query parameters with from()", async () => {
  let requestUrl;
  const auth = createProjectAuthClient({
    apiBaseUrl: "https://api.example.test/api/v1",
    projectId: "project-id",
    anonKey: "pk_live_test",
    fetch: async (url) => {
      requestUrl = String(url);
      return ok({
        data: [],
        pagination: { limit: 10, offset: 0, hasMore: false },
      });
    },
  });

  const result = await auth
    .from("products")
    .select(["id", "name", "price"])
    .eq("status", "active")
    .gte("price", 20)
    .ilike("name", "%keyboard%")
    .order("price")
    .limit(10)
    .offset(0)
    .execute();

  const url = new URL(requestUrl);
  assert.equal(url.pathname, "/api/v1/client/project-id/data/products");
  assert.deepEqual(JSON.parse(url.searchParams.get("filters")), [
    { column: "status", op: "eq", value: "active" },
    { column: "price", op: "gte", value: 20 },
    { column: "name", op: "ilike", value: "%keyboard%" },
  ]);
  assert.equal(url.searchParams.get("select"), "id,name,price");
  assert.equal(url.searchParams.get("order"), "price.asc");
  assert.deepEqual(result.pagination, { limit: 10, offset: 0, hasMore: false });
});

test("uploads, lists, downloads, deletes and builds a public URL for storage", async () => {
  const calls = [];
  const auth = createProjectAuthClient({
    apiBaseUrl: "https://api.example.test/api/v1/",
    projectId: "project-id",
    anonKey: "pk_live_test",
    fetch: async (url, init) => {
      calls.push({ url: String(url), init });
      if (String(url).endsWith("/signin")) {
        return ok({
          accessToken: "project-access",
          tokenType: "Bearer",
          expiresIn: 900,
          refreshToken: "project-refresh",
          user: {
            id: "user-id",
            email: "person@example.test",
            role: "authenticated",
            metadata: {},
            emailVerified: true,
            disabled: false,
            createdAt: new Date().toISOString(),
          },
        });
      }
      if (String(url).endsWith("/download")) {
        return new Response(new Blob(["file-data"]), { status: 200 });
      }
      if (String(url).endsWith("/files") && init?.method === "POST") {
        return ok({ id: "file-id", name: "photo.png" });
      }
      if (String(url).includes("/files?")) {
        return ok({ items: [], nextCursor: null });
      }
      return ok({ message: "File deleted" });
    },
  });
  await auth.signIn("person@example.test", "correct horse battery staple");
  const storage = createStorageClient({
    apiBaseUrl: "https://api.example.test/api/v1/",
    auth,
  });
  const bucket = storage.from("bucket-id");

  const uploaded = await bucket.upload(new Blob(["image"]), "photo.png");
  const page = await bucket.list({ limit: 25, query: "photo" });
  const downloaded = await bucket.download("file-id");
  await bucket.remove("file-id");

  assert.equal(uploaded.id, "file-id");
  assert.equal(page.nextCursor, null);
  assert.equal(await downloaded.text(), "file-data");
  assert.equal(
    bucket.getPublicUrl("file-id"),
    "https://api.example.test/api/v1/storage/public/bucket-id/file-id",
  );
  assert.equal(
    calls[1].url,
    "https://api.example.test/api/v1/client/project-id/storage/buckets/bucket-id/files",
  );
  assert.equal(calls[1].init.body.get("file").name, "photo.png");
  assert.match(calls[2].url, /limit=25&q=photo/);
  assert.ok(
    calls.every(
      ({ init }) =>
        new Headers(init.headers).get("x-api-key") === "pk_live_test",
    ),
  );
  assert.ok(
    calls
      .slice(1)
      .every(
        ({ init }) =>
          new Headers(init.headers).get("authorization") ===
          "Bearer project-access",
      ),
  );
});
