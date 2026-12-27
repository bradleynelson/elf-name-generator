// espruar.com keeps an old release. This adds the mover page to that release's built site, and checks it there.
import { constants, copyFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { liveUrl, retryWhileProblems, status } from "./check-live-site.js";
import { checkReferences, listFiles } from "./release-site.js";

const moverRoot = fileURLToPath(new URL("../espruar/", import.meta.url));
export const MOVER_FILES = ["mover.html", "mover.css", "mover.js", "moveLink.js"];

/** @throws {Error} if the site already has a file of that name, or lacks one the mover borrows (fonts, icon) */
export function addMover(site) {
    const taken = MOVER_FILES.filter((file) => existsSync(path.join(site, file)));
    if (taken.length) throw new Error(`The old site already has: ${taken.join(", ")}`);
    for (const file of MOVER_FILES) {
        copyFileSync(path.join(moverRoot, file), path.join(site, file), constants.COPYFILE_EXCL);
    }
    checkReferences(site, listFiles(site));
}

export async function findMoverProblems(base, token) {
    const problems = [];
    for (const file of MOVER_FILES) {
        const { text } = await status(liveUrl(base, file, token));
        if (text !== readFileSync(path.join(moverRoot, file), "utf8")) {
            problems.push(`mover file differs from the release or is not served: ${file}`);
        }
    }
    return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        const [mode, target] = process.argv.slice(2);
        if (!target || (mode !== "add" && mode !== "check")) {
            throw new Error("Usage: node scripts/espruar-site.js add <built site> | check <address>");
        }
        if (mode === "add") addMover(target);
        else {
            const token = Date.now().toString(36);
            const problems = await retryWhileProblems((attempt) => findMoverProblems(target, `${token}-${attempt}`));
            if (problems.length) throw new Error(problems.join("\n"));
        }
        console.log(`Mover ${mode} passed: ${MOVER_FILES.length} files, ${target}`);
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}
