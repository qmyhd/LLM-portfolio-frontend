import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetcher, createFetcher } from "@/lib/api-fetcher";

function mockFetch(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: status < 400,
      status,
      json: async () => {
        if (body === undefined) throw new Error("no body");
        return body;
      },
    })
  );
}

const fail = (p: Promise<unknown>) =>
  p.then(
    () => {
      throw new Error("expected a rejection");
    },
    (e: unknown) => e as ApiError
  );

afterEach(() => vi.unstubAllGlobals());

describe("apiFetcher", () => {
  it("returns the body on success", async () => {
    mockFetch(200, { a: 1 });
    expect(await apiFetcher("/x")).toEqual({ a: 1 });
  });
  it("throws the server's error text and status", async () => {
    mockFetch(403, { error: "This account is waiting for approval" });
    const err = await fail(apiFetcher("/x"));
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toBe("This account is waiting for approval");
    expect(err.status).toBe(403);
  });
  it("falls back to detail, then to a generic message with the status", async () => {
    mockFetch(500, { detail: "boom" });
    expect((await fail(apiFetcher("/x"))).message).toBe("boom");
    mockFetch(502, undefined);
    expect((await fail(apiFetcher("/x"))).message).toBe("Request failed (502)");
  });
  it("keeps a hook's own prefix and fallback wording", async () => {
    const f = createFetcher({ prefix: "Orders error", fallback: "Failed to fetch orders" });
    mockFetch(500, { error: "bad" });
    expect((await fail(f("/x"))).message).toBe("Orders error: bad");
    mockFetch(500, {});
    expect((await fail(f("/x"))).message).toBe("Failed to fetch orders (500)");
  });
});
