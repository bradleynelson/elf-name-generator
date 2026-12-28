import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildMover, findMoverProblems, MOVER_FILES } from "./espruar-site.js";
import { listFiles } from "./release-site.js";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const moverRoot = path.join(repositoryRoot, "espruar");
const BORROWED = [
    "favicon.png",
    "fonts/OFL.txt",
    "fonts/dalelands-uncial.otf",
    "fonts/lato-400.woff2",
    "fonts/lato-700.woff2"
];
const sourceOf = (file) => path.join(BORROWED.includes(file) ? repositoryRoot : moverRoot, file);

function emptyFolder(t) {
    const folder = mkdtempSync(path.join(os.tmpdir(), "espruar-mover-test-"));
    t.after(() => rmSync(folder, { recursive: true, force: true }));
    return folder;
}

test("every file of the mover is published", () => {
    assert.deepEqual([...MOVER_FILES].sort(), readdirSync(moverRoot).sort());
});

test("espruar.com holds the mover as its front page, the files it borrows, and nothing else", (t) => {
    const site = path.join(emptyFolder(t), "site");
    buildMover(site);
    assert.deepEqual(listFiles(site), [...MOVER_FILES, ...BORROWED].sort());
    for (const file of listFiles(site)) {
        assert.deepEqual(readFileSync(path.join(site, file)), readFileSync(sourceOf(file)), file);
    }
    assert.match(readFileSync(path.join(site, "index.html"), "utf8"), /id="moverButton"/);
    assert.equal(readFileSync(path.join(site, "CNAME"), "utf8").trim(), "espruar.com");
});

test("the mover is never built into a folder that exists, which could hold other files", (t) => {
    const site = path.join(emptyFolder(t), "site");
    mkdirSync(site);
    assert.throws(() => buildMover(site), /EEXIST/);
    assert.deepEqual(listFiles(site), []);
});

test("the live check compares every file espruar.com serves with this release", async (t) => {
    const missing = new Set();
    const asked = [];
    t.mock.method(globalThis, "fetch", async (url) => {
        const file = new URL(url).pathname.slice(1) || "index.html";
        asked.push(file);
        if (missing.has(file)) return new Response("not found", { status: 404 });
        return new Response(readFileSync(sourceOf(file)));
    });
    assert.deepEqual(await findMoverProblems("https://example.com", "t"), []);
    // GitHub Pages reads CNAME for the domain; it isn't part of the page
    assert.deepEqual(asked.sort(), [...MOVER_FILES, ...BORROWED].filter((file) => file !== "CNAME").sort());
    missing.add("mover.js").add("favicon.png");
    assert.deepEqual(await findMoverProblems("https://example.com", "t"), [
        "mover file differs from the release or is not served: mover.js",
        "mover file differs from the release or is not served: favicon.png"
    ]);
});
