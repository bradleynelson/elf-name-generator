// Run separately with Node's test runner; these filesystem checks do not use Vitest/jsdom.
import assert from "node:assert/strict";
import {
    copyFileSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    symlinkSync,
    writeFileSync
} from "node:fs";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";
import { parse } from "yaml";
import { buildSite, verifySite } from "./release-site.js";
import {
    findDataProblems,
    getLiveExpectations,
    liveUrl,
    retryWhileProblems,
    waitForVersion
} from "./check-live-site.js";
import { stampText, stampedVersion } from "./stamp-version.js";
import { bumpVersion, nextVersion } from "./version.js";
import { countStrykerDisables, strykerDisableProblems } from "./check-stryker-disables.js";
import { DEFAULT_SPECIES, SPECIES } from "../js/core/species.js";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const approvedFiles = JSON.parse(readFileSync(path.join(repositoryRoot, "release-files.json"), "utf8"));

function fixture(t) {
    const root = mkdtempSync(path.join(os.tmpdir(), "espruar-release-test-"));
    t.after(() => {
        if (path.dirname(root) !== os.tmpdir() || !path.basename(root).startsWith("espruar-release-test-")) {
            throw new Error("Refusing to remove a fixture outside the test directory.");
        }
        rmSync(root, { recursive: true, force: true });
    });
    copyFileSync(path.join(repositoryRoot, "release-files.json"), path.join(root, "release-files.json"));
    for (const file of approvedFiles) {
        mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        copyFileSync(path.join(repositoryRoot, file), path.join(root, file));
    }
    return root;
}

test("packages the real site and leaves private notes and tooling out", (t) => {
    const root = fixture(t);
    writeFileSync(path.join(root, "NOTES.md"), "private instructions");
    writeFileSync(path.join(root, "private-research.pdf"), "private research");
    mkdirSync(path.join(root, "js", "notes"));
    writeFileSync(path.join(root, "js", "notes", "private.js"), "private notes in an asset directory");
    assert.equal(buildSite(root), approvedFiles.length + 1);
    assert.equal(verifySite(root), approvedFiles.length + 1);
    assert.throws(() => readFileSync(path.join(root, "dist", "NOTES.md")), /ENOENT/);
    assert.throws(() => readFileSync(path.join(root, "dist", "private-research.pdf")), /ENOENT/);
    assert.throws(() => readFileSync(path.join(root, "dist", "js", "notes", "private.js")), /ENOENT/);
    assert.equal(buildSite(root), approvedFiles.length + 1);
});

test("the source files carry one version on every local script, stylesheet and data reference", () => {
    const version = JSON.parse(readFileSync(path.join(repositoryRoot, "package.json"), "utf8")).version;
    const read = (file) => readFileSync(path.join(repositoryRoot, file), "utf8");
    assert.equal(stampedVersion(repositoryRoot), version, "the page is stamped with the package version");
    assert.match(read("index.html"), new RegExp(`src="js/app\\.js\\?v=${version}"`));
    assert.match(read("index.html"), new RegExp(`href="data/elfNames\\.json\\?v=${version}"`));
    assert.match(read("index.html"), /href="favicon\.ico"/, "files that never change are not stamped");
    assert.match(read("js/app.js"), new RegExp(`from "\\./core/generators\\.js\\?v=${version}"`));
    assert.match(read("js/core/generators.js"), new RegExp(`from "\\./ElfNameGenerator\\.js\\?v=${version}"`));
    assert.match(read("js/core/species.js"), new RegExp(`"data/elfNames\\.json\\?v=${version}"`));
    assert.match(read("js/core/ElfNameGenerator.js"), new RegExp(`from "\\./random\\.js\\?v=${version}"`));
});

test("the page preloads every script it publishes, so none is found late during loading", () => {
    const html = readFileSync(path.join(repositoryRoot, "index.html"), "utf8");
    const preloaded = [...html.matchAll(/<link rel="modulepreload" href="([^"?]+)/g)].map((match) => match[1]);
    const scripts = approvedFiles.filter((file) => file.startsWith("js/"));
    assert.deepEqual([...preloaded].sort(), [...scripts].sort());
});

// Every species' file is needed for the first name, but asking for them all this early holds back the page's own text
test("the page preloads only the default species' data file, at the address the app fetches", () => {
    const html = readFileSync(path.join(repositoryRoot, "index.html"), "utf8");
    const preloaded = [...html.matchAll(/<link rel="preload" href="([^"]+)" as="fetch" crossorigin \/>/g)];
    assert.deepEqual(
        preloaded.map((match) => match[1]),
        [SPECIES[DEFAULT_SPECIES].dataFile]
    );
});

const UNRELEASED = "## [Unreleased]\n\n### Fixed\n\n- A fix.\n\n## [4.1.4] - 2026-10-30\n";

// the files a version bump rewrites, with written-up changes waiting in the changelog
function bumpFixture(t, changelog = UNRELEASED) {
    const root = fixture(t);
    for (const file of ["package.json", "package-lock.json"]) {
        copyFileSync(path.join(repositoryRoot, file), path.join(root, file));
    }
    writeFileSync(path.join(root, "CHANGELOG.md"), changelog);
    return root;
}

test("a version bump moves the version, footer, stamps and changelog together", (t) => {
    const root = bumpFixture(t);
    const read = (file) => readFileSync(path.join(root, file), "utf8");
    const next = nextVersion(JSON.parse(read("package.json")).version, "patch");
    assert.equal(bumpVersion(root, "patch", new Date(2027, 2, 4)), next);
    assert.equal(JSON.parse(read("package.json")).version, next);
    assert.equal(JSON.parse(read("package-lock.json")).packages[""].version, next);
    assert.ok(read("index.html").includes(`v${next} - Last Updated 03-04-27`));
    assert.match(read("sitemap.xml"), /<lastmod>2027-03-04<\/lastmod>/);
    assert.equal(stampedVersion(root), next);
    assert.ok(read("CHANGELOG.md").startsWith(`## [${next}] - 2027-03-04\n\n### Fixed`));
});

test("a version bump can be major, minor or patch, and nothing else", () => {
    assert.equal(nextVersion("4.1.4", "major"), "5.0.0");
    assert.equal(nextVersion("4.1.4", "minor"), "4.2.0");
    assert.equal(nextVersion("4.1.4", "patch"), "4.1.5");
    assert.throws(() => nextVersion("4.1.4", "huge"), /Invalid version type: huge/);
});

test("a version bump that cannot update every file changes none of them", (t) => {
    const versionOf = (root) => JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")).version;
    const noChanges = bumpFixture(t, "## [4.1.4] - 2026-10-30\n");
    const was = versionOf(noChanges);
    assert.throws(() => bumpVersion(noChanges, "patch"), /\[Unreleased\]/);
    assert.equal(versionOf(noChanges), was);
    const noFooter = bumpFixture(t);
    const page = path.join(noFooter, "index.html");
    writeFileSync(page, readFileSync(page, "utf8").replace("Last Updated", "Updated"));
    assert.throws(() => bumpVersion(noFooter, "patch"), /footer/);
    assert.equal(versionOf(noFooter), was);
});

test("refuses a release whose stamps are missing or disagree", (t) => {
    const root = fixture(t);
    const script = path.join(root, "js", "app.js");
    const original = readFileSync(script, "utf8");
    // an import without its stamp could be served from an older cache
    writeFileSync(script, original.replace(/(from "\.\/[^"?]+\.js)\?v=[\w.-]+"/, '$1"'));
    assert.throws(() => buildSite(root), /Version stamp missing or not/);
    writeFileSync(script, original);
    const html = path.join(root, "index.html");
    writeFileSync(html, readFileSync(html, "utf8").replace(/\?v=[\w.-]+/, "?v=0.0.0"));
    assert.throws(() => buildSite(root), /Version stamp missing or not 0\.0\.0/);
});

test("rejects missing required assets", (t) => {
    const root = fixture(t);
    rmSync(path.join(root, "favicon.png"));
    assert.throws(() => buildSite(root), /ENOENT/);
});

test("rejects extra files during verification and rebuild without deleting them", (t) => {
    const root = fixture(t);
    buildSite(root);
    const privateFile = path.join(root, "dist", "DECISIONS.md");
    writeFileSync(privateFile, "private decisions");
    assert.throws(() => verifySite(root), /missing or unapproved/);
    assert.throws(() => buildSite(root), /Unexpected release files/);
    assert.equal(readFileSync(privateFile, "utf8"), "private decisions");
});

test("rejects changed output and malformed JSON", (t) => {
    const root = fixture(t);
    buildSite(root);
    writeFileSync(path.join(root, "dist", "index.html"), "modified release");
    assert.throws(() => verifySite(root), /differs from source/);
    writeFileSync(path.join(root, "data", "elfNames.json"), "not JSON");
    assert.throws(() => buildSite(root), SyntaxError);
});

test("rejects traversal, globs, and private/tooling files in the release list", (t) => {
    const root = fixture(t);
    for (const file of ["../secret.js", "js/**", "NOTES.md", "package.json", "research.pdf", "js/../private.js"]) {
        writeFileSync(path.join(root, "release-files.json"), JSON.stringify([...approvedFiles, file]));
        assert.throws(() => buildSite(root), /Unsafe release path/);
    }
});

test("rejects newly referenced assets unless they are explicitly approved", (t) => {
    const root = fixture(t);
    writeFileSync(path.join(root, "js", "ui.js"), 'import "./new-module.js";');
    writeFileSync(path.join(root, "js", "new-module.js"), "export const value = 1;");
    assert.throws(() => buildSite(root), /Unapproved or missing dependency/);
});

test("rejects links in output directories before writing through them", (t) => {
    const root = fixture(t);
    const other = fixture(t);
    mkdirSync(path.join(root, "dist"));
    symlinkSync(path.join(other, "js"), path.join(root, "dist", "js"), "junction");
    const before = readFileSync(path.join(other, "js", "app.js"));
    assert.throws(() => buildSite(root), /Links are forbidden/);
    assert.deepEqual(readFileSync(path.join(other, "js", "app.js")), before);
});

test("rejects a linked source directory", (t) => {
    const root = fixture(t);
    const other = fixture(t);
    rmSync(path.join(root, "js"), { recursive: true });
    symlinkSync(path.join(other, "js"), path.join(root, "js"), "junction");
    assert.throws(() => buildSite(root), /without links/);
});

const readWorkflow = () => parse(readFileSync(path.join(repositoryRoot, ".github", "workflows", "ci-cd.yml"), "utf8"));

test("a merge into production's main publishes to heraldsholdfast.com only; each site has its own manual box", () => {
    const { jobs, on } = readWorkflow();
    const production = { repository: "bradleynelson/elf-name-generator", ref: "refs/heads/main" };
    const published = (github, inputs = {}) =>
        ["deploy-holdfast", "deploy-espruar"].filter((job) =>
            vm.runInNewContext(jobs[job].if, { github: { ...production, ...github }, inputs })
        );
    const byHand = { event_name: "workflow_dispatch" };
    assert.deepEqual(published({ event_name: "push" }), ["deploy-holdfast"]);
    assert.deepEqual(published(byHand, { confirm_holdfast: true, confirm_espruar: false }), ["deploy-holdfast"]);
    assert.deepEqual(published(byHand, { confirm_holdfast: false, confirm_espruar: true }), ["deploy-espruar"]);
    assert.deepEqual(published(byHand, { confirm_holdfast: false, confirm_espruar: false }), []);
    const everyBox = { confirm_holdfast: true, confirm_espruar: true };
    for (const elsewhere of [
        { repository: "bradleynelson/elf-name-generator-dev" },
        { repository: "someone/elf-name-generator" },
        { ref: "refs/heads/develop" },
        { ref: "refs/heads/feature/redesign-elves" }
    ]) {
        assert.deepEqual(published({ event_name: "push", ...elsewhere }), []);
        assert.deepEqual(published({ ...byHand, ...elsewhere }, everyBox), []);
    }
    for (const event_name of ["pull_request", "schedule"]) assert.deepEqual(published({ event_name }, everyBox), []);
    for (const box of Object.values(on.workflow_dispatch.inputs)) assert.equal(box.default, false);
});

test("heraldsholdfast.com gets only the checked files, as static files, and is checked after deploying", () => {
    const { jobs } = readWorkflow();
    const deployment = jobs["deploy-holdfast"];
    assert.equal(deployment.needs, "test");
    assert.deepEqual(deployment.permissions, { contents: "read" });
    assert.equal(deployment.concurrency["cancel-in-progress"], false);
    const checkout = deployment.steps.find((step) => step.uses?.startsWith("actions/checkout@"));
    assert.equal(checkout.with["persist-credentials"], false);
    const stages = deployment.steps
        .map(
            (step) =>
                `${step.uses || step.run}`.match(/release-site\.js \w+|wrangler-action|check-live-site\.js .*/)?.[0]
        )
        .filter(Boolean);
    assert.deepEqual(stages, [
        "release-site.js build",
        "release-site.js check",
        "wrangler-action",
        "check-live-site.js https://heraldsholdfast.com"
    ]);

    const config = JSON.parse(readFileSync(path.join(repositoryRoot, "wrangler.json"), "utf8"));
    assert.equal(config.main, undefined, "no server code");
    assert.deepEqual(config.assets, {
        directory: "./dist",
        html_handling: "auto-trailing-slash",
        not_found_handling: "none"
    });
    assert.deepEqual(config.routes, [{ pattern: "heraldsholdfast.com", custom_domain: true }]);
    assert.equal(config.workers_dev, false, "no second public address");
    assert.equal(config.preview_urls, false);
});

test("espruar.com is published through GitHub Pages: only the mover", () => {
    const workflow = readWorkflow();
    const deployment = workflow.jobs["deploy-espruar"];
    assert.deepEqual(workflow.permissions, { contents: "read" });
    // Pages' own deployment: no write access to the repository's contents
    assert.deepEqual(deployment.permissions, { contents: "read", pages: "write", "id-token": "write" });
    assert.equal(deployment.environment.name, "github-pages");
    assert.equal(deployment.needs, "test");
    assert.equal(deployment.concurrency["cancel-in-progress"], false);
    assert.equal(workflow.jobs.test["timeout-minutes"], 15);
    assert.equal(workflow.jobs.test.concurrency["cancel-in-progress"], true);
    assert.equal(deployment["timeout-minutes"], 20);
    assert.equal(workflow.jobs["deploy-dev"], undefined);
    const upload = deployment.steps.find((step) => step.uses?.startsWith("actions/upload-pages-artifact@"));
    assert.equal(upload.with.path, "./espruar-site");
    // a re-run of the job uploads a second artifact into the same run, so each attempt names its own
    const attemptName = "github-pages-${{ github.run_attempt }}";
    assert.equal(upload.with.name, attemptName);
    const deploy = deployment.steps.find((step) => step.uses?.startsWith("actions/deploy-pages@"));
    assert.equal(deploy.with.artifact_name, attemptName);
    const stages = deployment.steps
        .map((step) => step.run || step.uses.match(/upload-pages-artifact|deploy-pages/)?.[0])
        .filter(Boolean);
    assert.deepEqual(stages, [
        "node scripts/espruar-site.js build espruar-site",
        "upload-pages-artifact",
        "deploy-pages",
        "node scripts/espruar-site.js check https://espruar.com"
    ]);
    const checkouts = [workflow.jobs.test, deployment].flatMap((job) =>
        job.steps.filter((step) => step.uses?.startsWith("actions/checkout@"))
    );
    for (const checkout of checkouts) assert.equal(checkout.with["persist-credentials"], false);
    const testCommands = workflow.jobs.test.steps.map((step) => step.run || "").join("\n");
    assert.match(testCommands, /npm run check/);
    const checkRunner = readFileSync(path.join(repositoryRoot, "scripts", "check.js"), "utf8");
    for (const required of [
        "lint",
        "format:check",
        "check:duplication",
        "check:unused",
        "test:coverage",
        "test:release",
        "build:site",
        "check:release"
    ]) {
        assert.match(checkRunner, new RegExp(`"${required.replace(":", "\\:")}"`));
    }
    // in a terminal, plain `vitest` waits for file changes, so the gate would never finish when run locally
    const scripts = JSON.parse(readFileSync(path.join(repositoryRoot, "package.json"), "utf8")).scripts;
    assert.match(scripts["test:coverage"], /^vitest run /);
    // every action in every workflow is pinned to a full commit SHA
    const workflowsDir = path.join(repositoryRoot, ".github", "workflows");
    for (const file of readdirSync(workflowsDir).filter((name) => name.endsWith(".yml"))) {
        const jobs = parse(readFileSync(path.join(workflowsDir, file), "utf8")).jobs;
        for (const step of Object.values(jobs).flatMap((job) => job.steps)) {
            if (step.uses) assert.match(step.uses, /@[0-9a-f]{40}$/, `${file}: ${step.uses}`);
        }
    }
});

test("the published site names heraldsholdfast.com as its address everywhere, and never the old one", () => {
    const read = (file) => readFileSync(path.join(repositoryRoot, file), "utf8");
    const page = read("index.html");
    const address = "https://heraldsholdfast.com/";
    assert.match(page, new RegExp(`<link rel="canonical" href="${address}" />`));
    assert.match(page, new RegExp(`<meta property="og:url" content="${address}" />`));
    assert.match(page, new RegExp(`"url": "${address}"`));
    assert.match(read("sitemap.xml"), new RegExp(`<loc>${address}</loc>`));
    assert.match(read("robots.txt"), new RegExp(`^Sitemap: ${address}sitemap\\.xml$`, "m"));
    for (const file of ["index.html", "sitemap.xml", "robots.txt"]) {
        assert.doesNotMatch(read(file), /https:\/\/(?:www\.)?espruar\.com/, file);
    }
});

test("the live check asks for the page at the site's root, since a host may redirect /index.html there", () => {
    assert.equal(liveUrl("https://example.com", "index.html", "t"), "https://example.com/?live-check=t");
    assert.equal(liveUrl("https://example.com", "js/app.js", "t"), "https://example.com/js/app.js?live-check=t");
});

test("the live check expects every approved file served and every other tracked file hidden", () => {
    const tracked = ["index.html", "js/app.js", "package.json", "README.md", "tests/app.test.js"];
    const { served, hidden } = getLiveExpectations(["index.html", "js/app.js"], tracked);
    assert.deepEqual(served, ["index.html", "js/app.js"]);
    assert.deepEqual(hidden, ["README.md", "package.json", "tests/app.test.js"]);
});

test("the live check passes at once when the site is right from the start", async () => {
    let attempts = 0;
    const problems = await retryWhileProblems(async () => (attempts++, []), { attempts: 5, waitMs: 0 });
    assert.deepEqual(problems, []);
    assert.equal(attempts, 1);
});

test("the live check passes when the previous deployment's answers clear within the time allowed", async () => {
    // the old deployment still answers the first two attempts
    const answers = [["file outside the release is reachable (200): package.json"], ["same again"], []];
    const seen = [];
    const problems = await retryWhileProblems(async (attempt) => (seen.push(attempt), answers[attempt - 1]), {
        attempts: 5,
        waitMs: 0
    });
    assert.deepEqual(problems, []);
    assert.deepEqual(seen, [1, 2, 3]);
});

test("the live check reports the last problems, after the attempts allowed, when they never clear", async () => {
    let attempts = 0;
    const problems = await retryWhileProblems(
        async (attempt) => (attempts++, [`still reachable on attempt ${attempt}`]),
        {
            attempts: 4,
            waitMs: 0
        }
    );
    assert.equal(attempts, 4);
    assert.deepEqual(problems, ["still reachable on attempt 4"]);
});

const unreachable = () => {
    throw new TypeError("fetch failed", { cause: { code: "ENOTFOUND" } });
};

test("the live check keeps trying a site that cannot be reached yet, such as a new address", async (t) => {
    const answers = [unreachable, unreachable, () => new Response('<script src="js/app.js?v=9.9.9"></script>')];
    const fetched = t.mock.method(globalThis, "fetch", async () => answers[fetched.mock.callCount()]());
    await waitForVersion("https://example.com", "9.9.9", "t", { attempts: 5, waitMs: 0 });
    assert.equal(fetched.mock.callCount(), 3);
});

test("the live check fails, saying why, when the site can never be reached or never shows the version", async (t) => {
    const wait = () => waitForVersion("https://example.com", "9.9.9", "t", { attempts: 2, waitMs: 0 });
    const fetched = t.mock.method(globalThis, "fetch", async () => unreachable());
    await assert.rejects(wait, /does not show version 9\.9\.9 \(last answer: ENOTFOUND\)/);
    assert.equal(fetched.mock.callCount(), 2);
    fetched.mock.mockImplementation(async () => new Response('<script src="js/app.js?v=9.9.8"></script>'));
    await assert.rejects(wait, /does not show version 9\.9\.9 \(last answer: 200\)/);
});

test("mutation testing runs monthly or by hand in production only, read-only, and judges the merged rerun", () => {
    const workflow = parse(readFileSync(path.join(repositoryRoot, ".github", "workflows", "mutation.yml"), "utf8"));
    // not on pushes or pull requests: a full run takes hours
    assert.deepEqual(Object.keys(workflow.on).sort(), ["schedule", "workflow_dispatch"]);
    assert.deepEqual(workflow.permissions, { contents: "read" });
    const { mutation: parts, summary } = workflow.jobs;
    for (const job of [parts, summary]) {
        assert.equal(job.if, "github.repository == 'bradleynelson/elf-name-generator'");
        assert.equal(job.permissions, undefined, "no job widens the read-only permissions");
        const checkout = job.steps.find((step) => step.uses?.startsWith("actions/checkout@"));
        assert.equal(checkout.with["persist-credentials"], false);
    }
    const stepOf = (job, pattern) => job.steps.find((step) => pattern.test(step.uses || step.run || ""));

    // the parts are numbered 1..n without a gap, and one that fails does not stop the others
    const numbers = parts.strategy.matrix.part;
    assert.deepEqual(
        numbers,
        numbers.map((_, i) => i + 1)
    );
    assert.equal(parts.strategy["fail-fast"], false);
    assert.equal(
        stepOf(parts, /mutation-run/).run,
        "node scripts/mutation-run.js ${{ matrix.part }}/${{ strategy.job-total }}"
    );
    const keptPart = stepOf(parts, /upload-artifact@/);
    assert.equal(keptPart.with.name, "mutation-part-${{ matrix.part }}");
    assert.equal(keptPart.with["if-no-files-found"], "error", "a part without a report cannot pass unnoticed");

    // judged once, and only when every part finished
    assert.equal(summary.needs, "mutation");
    assert.equal(stepOf(summary, /download-artifact@/).with.pattern, "mutation-part-*");
    assert.match(stepOf(summary, /mutation-summary/).run, /parts\/\*\/mutation\.merged\.json$/);
    // a moved missed count fails the summary step; the report must still be kept
    const kept = stepOf(summary, /upload-artifact@/);
    assert.equal(kept.if, "${{ !cancelled() }}");
    assert.equal(kept.with.name, "mutation-report");
    const scripts = JSON.parse(readFileSync(path.join(repositoryRoot, "package.json"), "utf8")).scripts;
    assert.equal(scripts["test:mutation"], "node scripts/mutation-run.js && node scripts/mutation-summary.js");
    const config = JSON.parse(readFileSync(path.join(repositoryRoot, "stryker.config.json"), "utf8"));
    assert.deepEqual(config.mutate, ["js/core/**/*.js", "js/sourcesPanel.js"]);
    // Stryker's own floor would judge the first pass, before its timeouts are rerun; the missed ceiling judges instead
    assert.equal(config.thresholds.break, null);
});

test("the Stryker disable ceiling fails when a file gains or loses a directive, naming the file", () => {
    assert.deepEqual(strykerDisableProblems({ "js/a.js": 2 }, { "js/a.js": 2 }), []);
    const more = strykerDisableProblems({ "js/a.js": 3, "js/new.js": 1 }, { "js/a.js": 2 });
    assert.equal(more.length, 2);
    assert.match(more[0], /^js\/a\.js: 3 Stryker disable directives, ceiling 2\./);
    assert.match(more[1], /^js\/new\.js: 1 Stryker disable directives, ceiling 0\./);
    const fewer = strykerDisableProblems({ "js/a.js": 1 }, { "js/a.js": 2, "js/gone.js": 1 });
    assert.match(fewer[0], /^js\/a\.js: .*Lower the ceiling to 1 /);
    assert.match(fewer[1], /^js\/gone\.js: .*Lower the ceiling to 0 /);
});

test("the recorded Stryker disable ceiling matches the directives in js/", () => {
    const ceiling = JSON.parse(readFileSync(path.join(repositoryRoot, "stryker-disable-ceiling.json"), "utf8"));
    assert.deepEqual(strykerDisableProblems(countStrykerDisables(), ceiling), []);
});

async function serveData(t, body) {
    const requested = [];
    const server = createServer((request, response) => {
        requested.push(request.url);
        response.end(body);
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    t.after(() => server.close());
    return { base: `http://127.0.0.1:${server.address().port}`, requested };
}

test("the live check accepts a data file that matches the release bytes, asked for at the page's versioned URL", async (t) => {
    const release = readFileSync(path.join(repositoryRoot, "data/elfNames.json"), "utf8");
    const { base, requested } = await serveData(t, release);
    assert.deepEqual(await findDataProblems(base, repositoryRoot, "9.9.9", ["data/elfNames.json", "index.html"]), []);
    assert.deepEqual(requested, ["/data/elfNames.json?v=9.9.9"]);
});

test("the live check reports a data file whose contents differ from the release, such as an old schema", async (t) => {
    const { base } = await serveData(t, JSON.stringify({ schema: 4 }));
    assert.deepEqual(await findDataProblems(base, repositoryRoot, "9.9.9", ["data/elfNames.json"]), [
        "served data differs from the release: data/elfNames.json"
    ]);
});

test("the stamper adds the version to every literal local import form", () => {
    const stamped = (text) => stampText("js/a.js", text, "1.2.3");
    assert.equal(stamped('import { x } from "./b.js";'), 'import { x } from "./b.js?v=1.2.3";');
    assert.equal(stamped('export * from "../c.js";'), 'export * from "../c.js?v=1.2.3";');
    assert.equal(stamped('import "./side.js";'), 'import "./side.js?v=1.2.3";');
    assert.equal(stamped('const m = await import("./lazy.js");'), 'const m = await import("./lazy.js?v=1.2.3");');
    assert.equal(
        stamped('const FILE = "scene.svg";'),
        'const FILE = "scene.svg?v=1.2.3";',
        "the drawing a script fetches"
    );
    assert.equal(stamped('import("./lazy.js?v=0.0.1")'), 'import("./lazy.js?v=1.2.3")', "restamps an older stamp");
});

test("the stamper adds the version to the page's own files, drawings included", () => {
    const stamped = (text) => stampText("index.html", text, "1.2.3");
    assert.equal(stamped('<link href="style.css" />'), '<link href="style.css?v=1.2.3" />');
    assert.equal(stamped('<img src="herald.svg" alt="" />'), '<img src="herald.svg?v=1.2.3" alt="" />');
    assert.equal(stamped('<a href="https://example.com/a.svg">'), '<a href="https://example.com/a.svg">');
});

test("the release check refuses a side-effect or dynamic local import that has no stamp", (t) => {
    for (const unstamped of ['import "./core/generators.js";', 'void import("./core/generators.js");']) {
        const root = fixture(t);
        const script = path.join(root, "js", "app.js");
        writeFileSync(
            script,
            `${readFileSync(script, "utf8")}
${unstamped}
`
        );
        assert.throws(() => buildSite(root), /Version stamp missing or not/, unstamped);
    }
});
