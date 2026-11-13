import { describe, expect, it, vi } from "vitest";
import {
  createFirestoreClient,
  FirestoreRequestError,
} from "@/lib/firebase/firestore-rest";

const documentName = "projects/demo-project/databases/(default)/documents";
const documentsPath = `/v1/${documentName}`;

type Reply = { status?: number; body?: unknown };

const json = ({ status = 200, body = {} }: Reply) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const fakeFetch = (...replies: Reply[]) => {
  const queue = [...replies];
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    void input;
    void init;
    return json(queue.shift() ?? {});
  });
};

const createClient = (fetch: typeof globalThis.fetch) =>
  createFirestoreClient({
    projectId: "demo-project",
    origin: "http://127.0.0.1:8380",
    authorize: async () => "Bearer owner",
    fetch,
  });

const requestOf = (fetch: ReturnType<typeof fakeFetch>, call = 0) => {
  const [input, init] = fetch.mock.calls[call] ?? [];
  return {
    url: new URL(String(input)),
    method: init?.method ?? "GET",
    headers: new Headers(init?.headers),
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
  };
};

const abortedReply: Reply = {
  status: 409,
  body: { error: { code: 409, status: "ABORTED", message: "contention" } },
};

describe("createFirestoreClient", () => {
  it("reads a document and decodes its fields", async () => {
    const fetch = fakeFetch({
      body: { fields: { name: { stringValue: "Ada" } } },
    });

    await expect(createClient(fetch).get("users", "uid-1")).resolves.toEqual({
      name: "Ada",
    });
    const request = requestOf(fetch);
    expect(request.url.pathname).toBe(`${documentsPath}/users/uid-1`);
    expect(request.headers.get("authorization")).toBe("Bearer owner");
  });

  it("returns undefined for a missing document", async () => {
    const fetch = fakeFetch({ status: 404, body: { error: { code: 404 } } });

    await expect(
      createClient(fetch).get("users", "missing"),
    ).resolves.toBeUndefined();
  });

  it("escapes document ids in the path", async () => {
    const fetch = fakeFetch({ status: 404 });

    await createClient(fetch).get("users", "a b");

    expect(requestOf(fetch).url.pathname).toBe(`${documentsPath}/users/a%20b`);
  });

  it("overwrites the whole document on set", async () => {
    const fetch = fakeFetch({});

    await createClient(fetch).set("users", "uid-1", { name: "Ada" });

    const request = requestOf(fetch);
    expect(request.method).toBe("PATCH");
    expect(request.url.search).toBe("");
    expect(request.body).toEqual({ fields: { name: { stringValue: "Ada" } } });
  });

  it("updates only the given fields, and only on an existing document", async () => {
    const fetch = fakeFetch({});

    await createClient(fetch).update("users", "uid-1", { role: "admin" });

    const { url, method } = requestOf(fetch);
    expect(method).toBe("PATCH");
    expect(url.searchParams.getAll("updateMask.fieldPaths")).toEqual(["role"]);
    expect(url.searchParams.get("currentDocument.exists")).toBe("true");
  });

  it("throws the API's error status", async () => {
    const fetch = fakeFetch({
      status: 404,
      body: { error: { code: 404, status: "NOT_FOUND", message: "No doc" } },
    });

    const update = createClient(fetch).update("users", "x", { role: "admin" });

    await expect(update).rejects.toBeInstanceOf(FirestoreRequestError);
    await expect(update).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("runs a structured query and keeps only the returned documents", async () => {
    const fetch = fakeFetch({
      body: [
        {
          document: {
            name: `${documentName}/payments/p1`,
            fields: { uid: { stringValue: "uid-1" } },
          },
        },
        { readTime: "2026-01-01T00:00:00Z" },
      ],
    });

    const documents = await createClient(fetch).query("payments", {
      where: [{ field: "uid", equals: "uid-1" }],
      orderBy: { field: "createdAt", direction: "desc" },
      limit: 5,
    });

    expect(documents).toEqual([{ id: "p1", data: { uid: "uid-1" } }]);
    const request = requestOf(fetch);
    expect(request.url.pathname).toBe(`${documentsPath}:runQuery`);
    expect(request.body).toEqual({
      structuredQuery: {
        from: [{ collectionId: "payments" }],
        where: {
          fieldFilter: {
            field: { fieldPath: "uid" },
            op: "EQUAL",
            value: { stringValue: "uid-1" },
          },
        },
        orderBy: [
          { field: { fieldPath: "createdAt" }, direction: "DESCENDING" },
        ],
        limit: 5,
      },
    });
  });

  it("combines several filters with AND", async () => {
    const fetch = fakeFetch({ body: [] });

    await createClient(fetch).query("payments", {
      where: [
        { field: "uid", equals: "uid-1" },
        { field: "status", equals: "paid" },
      ],
    });

    expect(requestOf(fetch).body.structuredQuery.where).toEqual({
      compositeFilter: {
        op: "AND",
        filters: [
          expect.objectContaining({ fieldFilter: expect.any(Object) }),
          expect.objectContaining({ fieldFilter: expect.any(Object) }),
        ],
      },
    });
  });

  it("decodes a document found inside the transaction", async () => {
    const fetch = fakeFetch(
      { body: { transaction: "tx-1" } },
      {
        body: [
          {
            found: {
              name: `${documentName}/payments/p1`,
              fields: { status: { stringValue: "paid" } },
            },
          },
        ],
      },
      {},
    );

    await expect(
      createClient(fetch).runTransaction((tx) => tx.get("payments", "p1")),
    ).resolves.toEqual({ status: "paid" });
  });

  it("reads inside the transaction and commits its writes", async () => {
    const fetch = fakeFetch(
      { body: { transaction: "tx-1" } },
      { body: [{ missing: `${documentName}/payments/p1` }] },
      {},
    );

    const result = await createClient(fetch).runTransaction(async (tx) => {
      const stored = await tx.get("payments", "p1");
      tx.set("payments", "p1", { status: "paid" });
      return stored === undefined;
    });

    expect(result).toBe(true);
    expect(requestOf(fetch, 1).body).toEqual({
      transaction: "tx-1",
      documents: [`${documentName}/payments/p1`],
    });
    expect(requestOf(fetch, 2).body).toEqual({
      transaction: "tx-1",
      writes: [
        {
          update: {
            name: `${documentName}/payments/p1`,
            fields: { status: { stringValue: "paid" } },
          },
        },
      ],
    });
  });

  it("retries a transaction that lost a race", async () => {
    const fetch = fakeFetch(
      { body: { transaction: "tx-1" } },
      abortedReply,
      { body: { transaction: "tx-2" } },
      {},
    );
    const work = vi.fn(async () => "done");

    await expect(createClient(fetch).runTransaction(work)).resolves.toBe(
      "done",
    );
    expect(work).toHaveBeenCalledTimes(2);
  });

  it("rolls back and rethrows when the transaction callback fails", async () => {
    const fetch = fakeFetch({ body: { transaction: "tx-1" } }, {});

    await expect(
      createClient(fetch).runTransaction(async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(requestOf(fetch, 1).url.pathname).toBe(`${documentsPath}:rollback`);
  });

  it("keeps the callback's error when the rollback fails too", async () => {
    const fetch = fakeFetch({ body: { transaction: "tx-1" } }, abortedReply);

    await expect(
      createClient(fetch).runTransaction(async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
  });

  it("generates 20 character document ids", () => {
    const id = createClient(fakeFetch()).newDocumentId();

    expect(id).toMatch(/^[A-Za-z0-9]{20}$/);
  });
});
