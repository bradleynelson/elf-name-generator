// Packaging tests prove what dist/ holds; only this proves what the host serves. Run it from a Git checkout: it lists
// the tracked files.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
// A host can take a few minutes to serve a new version, or a new address, everywhere, so wait up to 10.
const VERSION_ATTEMPTS = 20;
const VERSION_WAIT_MS = 30_000;
// Redeploying the same version looks finished while the host still serves the old files, so keep checking for 5 minutes
// before calling them wrong.
const PROBLEM_ATTEMPTS = 10;
const PROBLEM_WAIT_MS = 30_000;

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

// approved, but read by GitHub Pages for its settings rather than served
const HOST_FILES = new Set(["CNAME"]);

export function getLiveExpectations(approved, tracked) {
    const isApproved = new Set(approved);
    return {
        served: approved.filter((file) => !HOST_FILES.has(file)),
        hidden: tracked.filter((file) => !isApproved.has(file)).sort()
    };
}

// Cloudflare redirects /index.html to /, so ask for the page there on every host. The query string is one the CDN has
// not cached, so each check sees what the host serves now.
export function liveUrl(base, file, token) {
    const address = file === "index.html" ? "" : file.split("/").map(encodeURIComponent).join("/");
    return `${base}/${address}?live-check=${token}`;
}

// A failed connection is an answer too, so the caller tries again: a new address may not resolve for the first seconds.
export async function status(url) {
    try {
        const response = await fetch(url, { redirect: "manual" });
        return { code: response.status, text: response.ok ? await response.text() : "" };
    } catch (error) {
        return { code: error.cause?.code ?? error.message, text: "" };
    }
}

/**
 * Runs findProblems(attempt) until it returns none, waiting between attempts; returns the problems still present
 * after the last attempt (an empty list means the site is right).
 */
export async function retryWhileProblems(findProblems, { attempts = PROBLEM_ATTEMPTS, waitMs = PROBLEM_WAIT_MS } = {}) {
    let problems = [];
    for (let attempt = 1; attempt <= attempts; attempt++) {
        problems = await findProblems(attempt);
        if (!problems.length) return [];
        if (attempt < attempts) await sleep(waitMs);
    }
    return problems;
}

/** @throws {Error} if the page does not show the version within the attempts allowed */
export async function waitForVersion(
    base,
    version,
    token,
    { attempts = VERSION_ATTEMPTS, waitMs = VERSION_WAIT_MS } = {}
) {
    const problems = await retryWhileProblems(
        async (attempt) => {
            const { code, text } = await status(liveUrl(base, "index.html", `${token}-${attempt}`));
            const isShown = code === 200 && text.includes(`?v=${version}"`);
            return isShown ? [] : [`${base}/ does not show version ${version} (last answer: ${code}).`];
        },
        { attempts, waitMs }
    );
    if (problems.length) throw new Error(problems[0]);
}

// Name data is checked at the versioned URL the page requests, against the release bytes (old data passes a version check).
export async function findDataProblems(base, root, version, served) {
    const problems = [];
    for (const file of served.filter((name) => name.startsWith("data/") && name.endsWith(".json"))) {
        const { text } = await status(`${base}/${file}?v=${version}`);
        if (text !== readFileSync(path.join(root, file), "utf8")) {
            problems.push(`served data differs from the release: ${file}`);
        }
    }
    return problems;
}

async function findProblems(base, root, version, served, hidden, token) {
    const problems = [];
    for (const file of served) {
        const { code } = await status(liveUrl(base, file, token));
        if (code !== 200) problems.push(`approved file not served (${code}): ${file}`);
    }
    for (const file of hidden) {
        const { code } = await status(liveUrl(base, file, token));
        if (code !== 404) problems.push(`file outside the release does not answer 404 (${code}): ${file}`);
    }
    return [...problems, ...(await findDataProblems(base, root, version, served))];
}

export async function checkLiveSite(base = "https://espruar.com", root = repositoryRoot) {
    const version = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")).version;
    const approved = JSON.parse(readFileSync(path.join(root, "release-files.json"), "utf8"));
    const tracked = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
    const { served, hidden } = getLiveExpectations(approved, tracked);
    const token = Date.now().toString(36);
    await waitForVersion(base, version, token);
    // a new token each attempt, so a cached answer from an earlier attempt is not read again
    const problems = await retryWhileProblems((attempt) =>
        findProblems(base, root, version, served, hidden, `${token}-${attempt}`)
    );
    if (problems.length) throw new Error(problems.join("\n"));
    return { version, served: served.length, hidden: hidden.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        const base = (process.argv[2] || "https://espruar.com").replace(/\/$/, "");
        const { version, served, hidden } = await checkLiveSite(base);
        console.log(
            `Live check passed: ${base} shows ${version}, ${served} approved files served, ${hidden} others 404.`
        );
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}
