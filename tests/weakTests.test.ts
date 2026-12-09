import { describe, expect, it } from "vitest";

import { weakTestsAnalyzer } from "../src/analyzers/weakTests.js";
import { contextOf } from "./helpers.js";

describe("weakTestsAnalyzer", () => {
  it("detecta una suite sin aserciones", async () => {
    const ctx = await contextOf({
      "tests/calculator.test.js": `test("suma dos números", () => { calc.add(1, 2); });`,
    });
    const findings = weakTestsAnalyzer.run(ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.severity).toBe("high");
    expect(findings[0]?.category).toBe("tests");
  });

  it("ignora suites con aserciones", async () => {
    const ctx = await contextOf({
      "tests/calculator.test.js": `test("suma dos números", () => { expect(calc.add(1, 2)).toBe(3); });`,
    });
    expect(weakTestsAnalyzer.run(ctx)).toHaveLength(0);
  });

  it("ignora archivos que no son de test", async () => {
    const ctx = await contextOf({ "src/calculator.ts": "test(1, 2);" });
    expect(weakTestsAnalyzer.run(ctx)).toHaveLength(0);
  });
});
