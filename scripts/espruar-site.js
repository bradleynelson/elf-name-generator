// espruar.com holds only the mover page (espruar/). This builds that site, and checks what it serves.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { liveUrl, retryWhileProblems, status } from "./check-live-site.js";
import { checkReferences, listFiles } from "./release-site.js";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
export const MOVER_FILES = ["index.html", "mover.css", "mover.js", "moveLink.js", "CNAME"];
// The fonts' license must ship with them.
const BORROWED_FILES = [
    "favicon.png",
    "fonts/lato-400.woff2",
    "fonts/lato-700.woff2",
    "fonts/dalelands-uncial.otf",
    "fonts/OFL.txt"
];
const SITE_FILES = [
    ...MOVER_FILES.map((file) => ({ file, source: path.join(repositoryRoot, "espruar", file) })),
    ...BORROWED_FILES.map((file) => ({ file, source: path.join(repositoryRoot, file) }))
];
// GitHub Pages reads it for the domain, so don't expect it to be served.
const HOST_FILE = "CNAME";

/** @throws {Error} if `site` already exists, or the page refers to a file that is not published */
export function buildMover(site) {
    mkdirSync(site);
    for (const { file, source } of SITE_FILES) {
        mkdirSync(path.dirname(path.join(site, file)), { recursive: true });
        copyFileSync(source, path.join(site, file));
    }
    checkReferences(site, listFiles(site));
}

export async function findMoverProblems(base, token) {
    const problems = [];
    for (const { file, source } of SITE_FILES.filter((entry) => entry.file !== HOST_FILE)) {
        const { text } = await status(liveUrl(base, file, token));
        if (text !== readFileSync(source, "utf8")) {
            problems.push(`mover file differs from the release or is not served: ${file}`);
        }
    }
    return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        const [mode, target] = process.argv.slice(2);
        if (!target || (mode !== "build" && mode !== "check")) {
            throw new Error("Usage: node scripts/espruar-site.js build <new folder> | check <address>");
        }
        if (mode === "build") buildMover(target);
        else {
            const token = Date.now().toString(36);
            const problems = await retryWhileProblems((attempt) => findMoverProblems(target, `${token}-${attempt}`));
            if (problems.length) throw new Error(problems.join("\n"));
        }
        console.log(`Mover ${mode} passed: ${SITE_FILES.length} files, ${target}`);
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}
