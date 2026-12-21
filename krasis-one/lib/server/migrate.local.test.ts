import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const URL = process.env.K1_TEST_PG;
describe.skipIf(!URL)("ensureSchema on a real Postgres", () => {
  it("creates the tables once, then is a no-op", async () => {
    process.env.POSTGRES_URL_NON_POOLING = URL;
    const { resetEnv } = await import("./env");
    resetEnv();
    const { ensureSchema } = await import("./migrate");
    expect(await ensureSchema()).toBe(true);
    expect(await ensureSchema()).toBe(true);
  });
});
