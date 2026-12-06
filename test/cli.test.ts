import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { main } from "../src/cli.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("cli", () => {
  it("check exits 0 on pass fixture", async () => {
    const code = await main(["check", join(root, "examples/pass/packet.json")]);
    expect(code).toBe(0);
  });

  it("check exits 1 on fail fixture", async () => {
    const code = await main(["check", join(root, "examples/fail/packet.json")]);
    expect(code).toBe(1);
  });

  it("version prints", async () => {
    const code = await main(["version"]);
    expect(code).toBe(0);
  });

  it("unknown command exits 2", async () => {
    const code = await main(["nope"]);
    expect(code).toBe(2);
  });
});
