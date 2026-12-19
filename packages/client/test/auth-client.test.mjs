import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
import {
  ProjectAuthClientError,
  createProjectAuthClient,
} from "../dist/index.js";

const session = (accessToken, refreshToken, expiresIn = 900) => ({
  accessToken,
  tokenType: "Bearer",
  expiresIn,
  refreshToken,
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

const ok = (data) =>
  new Response(JSON.stringify({ success: true, data }), { status: 200 });

const fail = (status, message) =>
  new Response(JSON.stringify({ success: false, message }), { status });

const createClient = (fetch) =>
  createProjectAuthClient({
    apiBaseUrl: "https://api.example.test/api/v1/",
    projectId: "project-id",
    anonKey: "pk_live_test",
    fetch,
  });

test("refreshes a token once for concurrent unauthorized requests and retries each once", async () => {
  let refreshes = 0;
  const calls = [];
  const client = createClient(async (url, init) => {
    calls.push({
      url: String(url),
      authorization: new Headers(init?.headers).get("authorization"),
    });
    if (String(url).endsWith("/signin")) {
      return ok(session("access-1", "refresh-1"));
    }
    if (String(url).endsWith("/refresh")) {
      refreshes += 1;
      await delay(20);
      return ok(session("access-2", "refresh-2"));
    }
    if (new Headers(init?.headers).get("authorization") === "Bearer access-1") {
      return fail(401, "Expired");
    }
    return ok({ result: "ok" });
  });

  await client.signIn("person@example.test", "correct horse battery staple");
  const results = await Promise.all([
    client.request("/data/first"),
    client.request("/data/second"),
  ]);

  assert.deepEqual(results, [{ result: "ok" }, { result: "ok" }]);
  assert.equal(refreshes, 1);
  assert.equal(calls.filter((call) => call.url.includes("/data/")).length, 4);
  assert.ok(
    calls
      .filter((call) => call.url.includes("/data/"))
      .every((call) =>
        call.url.startsWith(
          "https://api.example.test/api/v1/client/project-id/data/",
        ),
      ),
  );
});

test("proactively refreshes before issuing a request when the access token has expired", async () => {
  const calls = [];
  const client = createClient(async (url, init) => {
    calls.push({
      url: String(url),
      authorization: new Headers(init?.headers).get("authorization"),
    });
    if (String(url).endsWith("/signin")) {
      return ok(session("access-old", "refresh-old", 0));
    }
    if (String(url).endsWith("/refresh")) {
      return ok(session("access-new", "refresh-new"));
    }
    return ok({ done: true });
  });

  await client.signIn("person@example.test", "correct horse battery staple");
  await expectRequest(client.request("/data/items"), { done: true });

  assert.equal(calls.filter((call) => call.url.endsWith("/refresh")).length, 1);
  assert.equal(calls.at(-1)?.authorization, "Bearer access-new");
});

test("clears local session when refresh is rejected", async () => {
  const client = createClient(async (url) => {
    if (String(url).endsWith("/signin")) {
      return ok(session("access-old", "refresh-old", 0));
    }
    return fail(401, "Invalid refresh token");
  });

  await client.signIn("person@example.test", "correct horse battery staple");
  await assert.rejects(client.request("/data/items"), ProjectAuthClientError);
  assert.equal(client.isAuthenticated, false);
});

test("logout clears local tokens even if the server request fails", async () => {
  const client = createClient(async (url) => {
    if (String(url).endsWith("/signin")) {
      return ok(session("access", "refresh"));
    }
    return fail(503, "Unavailable");
  });

  await client.signIn("person@example.test", "correct horse battery staple");
  await assert.rejects(client.logout(), ProjectAuthClientError);
  assert.equal(client.isAuthenticated, false);
});

test("a refresh completing after logout cannot restore the cleared session", async () => {
  let resolveRefresh;
  const client = createClient(async (url) => {
    if (String(url).endsWith("/signin")) {
      return ok(session("access-old", "refresh-old", 0));
    }
    if (String(url).endsWith("/refresh")) {
      return new Promise((resolve) => {
        resolveRefresh = () =>
          resolve(ok(session("access-new", "refresh-new")));
      });
    }
    return ok({ loggedOut: true });
  });

  await client.signIn("person@example.test", "correct horse battery staple");
  const pendingRequest = client.request("/data/items");
  await new Promise((resolve) => setImmediate(resolve));
  await client.logout();
  resolveRefresh();
  await pendingRequest;

  assert.equal(client.isAuthenticated, false);
});

test("a failed account switch does not leave the previous account active", async () => {
  let signIns = 0;
  const client = createClient(async (url) => {
    if (String(url).endsWith("/signin")) {
      signIns += 1;
      return signIns === 1
        ? ok(session("access-first", "refresh-first"))
        : fail(401, "Invalid credentials");
    }
    return ok({});
  });

  await client.signIn("first@example.test", "correct horse battery staple");
  await assert.rejects(
    client.signIn("second@example.test", "incorrect password"),
    ProjectAuthClientError,
  );
  assert.equal(client.isAuthenticated, false);
});

test("does not retry a rejected request with a newly signed-in account", async () => {
  let resolveRequest;
  let signIns = 0;
  let dataCalls = 0;
  const client = createClient(async (url) => {
    if (String(url).endsWith("/signin")) {
      signIns += 1;
      return ok(
        signIns === 1
          ? session("access-first", "refresh-first")
          : session("access-second", "refresh-second"),
      );
    }
    if (String(url).includes("/data/")) {
      dataCalls += 1;
      return new Promise((resolve) => {
        resolveRequest = () => resolve(fail(401, "Expired"));
      });
    }
    return ok({});
  });

  await client.signIn("first@example.test", "correct horse battery staple");
  const request = client.request("/data/records");
  await new Promise((resolve) => setImmediate(resolve));
  await client.signIn("second@example.test", "correct horse battery staple");
  resolveRequest();

  await assert.rejects(request, (error) => error.status === 401);
  assert.equal(dataCalls, 1);
  assert.equal(client.isAuthenticated, true);
});

test("a late failed refresh cannot clear a newly signed-in session", async () => {
  let rejectRefresh;
  let signIns = 0;
  const client = createClient(async (url) => {
    if (String(url).endsWith("/signin")) {
      signIns += 1;
      return ok(
        signIns === 1
          ? session("access-old", "refresh-old", 0)
          : session("access-new", "refresh-new"),
      );
    }
    if (String(url).endsWith("/refresh")) {
      return new Promise((_, reject) => {
        rejectRefresh = () =>
          reject(new ProjectAuthClientError("Refresh unavailable", 0));
      });
    }
    return ok({});
  });

  await client.signIn("first@example.test", "correct horse battery staple");
  const request = client.request("/data/records");
  await new Promise((resolve) => setImmediate(resolve));
  await client.signIn("second@example.test", "correct horse battery staple");
  rejectRefresh();

  await assert.rejects(request, ProjectAuthClientError);
  assert.equal(client.isAuthenticated, true);
});

async function expectRequest(promise, expected) {
  assert.deepEqual(await promise, expected);
}
