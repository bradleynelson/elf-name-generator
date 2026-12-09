import { describe, expect, it } from "vitest";
// The generators never touch the page, so their tests run in Node: starting jsdom for each file cost a third of the run
describe("core test environment", () => {
    it("has no page, so a core module that reaches for one fails here", () => {
        expect(typeof window).toBe("undefined");
        expect(typeof document).toBe("undefined");
    });
});
