import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { addMover, findMoverProblems, MOVER_FILES } from "./espruar-site.js";

const moverRoot = fileURLToPath(new URL("../espruar/", import.meta.url));
const BORROWED = ["favicon.png", "fonts/lato-400.woff2", "fonts/lato-700.woff2", "fonts/dalelands-uncial.otf"];

function oldSite(t, files = BORROWED) {
    const site = mkdtempSync(path.join(os.tmpdir(), "espruar-mover-test-"));
    t.after(() => rmSync(site, { recursive: true, force: true }));
    for (const file of ["index.html", ...files]) {
        mkdirSync(path.dirname(path.join(site, file)), { recursive: true });
        writeFileSync(path.join(site, file), `old ${file}`);
    }
    return site;
}

test("every file of the mover is published", () => {
    assert.deepEqual([...MOVER_FILES].sort(), readdirSync(moverRoot).sort());
});

test("the mover is added beside the old site, whose own files stay as they are", (t) => {
    const site = oldSite(t);
    addMover(site);
    for (const file of MOVER_FILES) {
        assert.deepEqual(readFileSync(path.join(site, file)), readFileSync(path.join(moverRoot, file)));
    }
    assert.equal(readFileSync(path.join(site, "index.html"), "utf8"), "old index.html");
});

test("the mover never replaces a file the old site has", (t) => {
    const site = oldSite(t, [...BORROWED, MOVER_FILES.at(-1)]);
    assert.throws(() => addMover(site), /already has/);
    assert.equal(readFileSync(path.join(site, MOVER_FILES.at(-1)), "utf8"), `old ${MOVER_FILES.at(-1)}`);
    assert.equal(existsSync(path.join(site, MOVER_FILES[0])), false, "nothing is added when one file cannot be");
});

test("the mover is refused when the old site lacks a file it borrows", (t) => {
    assert.throws(() => addMover(oldSite(t, BORROWED.slice(1))), /favicon\.png/);
});

test("the live check compares each of the mover's files with this release", async (t) => {
    const missing = new Set();
    t.mock.method(globalThis, "fetch", async (url) => {
        const file = new URL(url).pathname.slice(1);
        if (missing.has(file)) return new Response("not found", { status: 404 });
        return new Response(readFileSync(path.join(moverRoot, file)));
    });
    assert.deepEqual(await findMoverProblems("https://example.com", "t"), []);
    missing.add("mover.js");
    assert.deepEqual(await findMoverProblems("https://example.com", "t"), [
        "mover file differs from the release or is not served: mover.js"
    ]);
});
