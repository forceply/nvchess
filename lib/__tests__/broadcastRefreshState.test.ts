import { beforeEach, describe, expect, it, jest } from "@jest/globals";

const query = jest.fn<(sql: string) => Promise<unknown>>();
jest.unstable_mockModule("../db", () => ({ pool: { query } }));

beforeEach(() => {
  jest.resetModules();
  query.mockReset();
});

describe("broadcast refresh schema readiness", () => {
  it("requires only a read-only schema probe, cached after success", async () => {
    query.mockImplementation(async () => ({ rows: [] }));
    const { ensureBroadcastRefreshStateTable } = await import("../broadcastRefreshState");

    await ensureBroadcastRefreshStateTable();
    await ensureBroadcastRefreshStateTable();

    expect(query).toHaveBeenCalledTimes(1);
    const sql = query.mock.calls[0][0].replace(/\s+/g, " ").trim();
    expect(sql).toMatch(/^SELECT key, dataset_hash, last_checked_at, last_changed_at FROM broadcast_refresh_state LIMIT 0$/);
  });

  it.each(["42P01", "42703"])("reports missing schema (%s) and retries after migration", async (code) => {
    query.mockImplementationOnce(async () => { throw Object.assign(new Error("missing schema"), { code }); });
    query.mockImplementationOnce(async () => ({ rows: [] }));
    const { ensureBroadcastRefreshStateTable, BroadcastRefreshSchemaError } = await import("../broadcastRefreshState");

    await expect(ensureBroadcastRefreshStateTable()).rejects.toBeInstanceOf(BroadcastRefreshSchemaError);
    await expect(ensureBroadcastRefreshStateTable()).resolves.toBeUndefined();
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("preserves permission and connectivity errors; never attempts DDL", async () => {
    const denied = Object.assign(new Error("permission denied"), { code: "42501" });
    query.mockImplementationOnce(async () => { throw denied; });
    const { ensureBroadcastRefreshStateTable } = await import("../broadcastRefreshState");

    await expect(ensureBroadcastRefreshStateTable()).rejects.toBe(denied);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][0]).not.toMatch(/CREATE|ALTER|DROP/i);
  });
});
