import { configDefaults, defineConfig } from "vitest/config";

// The site's scripts import each other as "./x.js?v=<version>" (cache-busting stamps, see scripts/stamp-version.js).
// Tests load and mock the plain module, so the stamp is dropped when resolving.
const ignoreVersionStamp = {
    name: "ignore-version-stamp",
    enforce: "pre",
    resolveId(source, importer) {
        const plain = source.replace(/\?v=[\w.-]+$/, "");
        return plain === source ? null : this.resolve(plain, importer, { skipSelf: true });
    }
};

// the core tests that save names to localStorage and read them back
const savesNames = [
    "tests/core/elfRecordedOutput.test.js",
    "tests/core/savedByOldReleases.test.js",
    "tests/core/twoWordNames.test.js"
];

// a mutation run stopped early leaves its sandbox, with copies of every test, in .stryker-tmp
// the tests that save names would kill nearly every generator mutant, hiding which behaviour tests are missing
const excluded = [
    ...configDefaults.exclude,
    ".stryker-tmp/**",
    ...(process.env.STRYKER_MUTATOR_WORKER ? savesNames : [])
];

// the generators in js/core never touch the page, so their tests run in Node; the page tests, and the core tests that
// save names, get jsdom
const project = (name, environment, include, notInProject = [], extraSetup = []) => ({
    extends: true,
    test: {
        name,
        environment,
        include,
        exclude: [...excluded, ...notInProject],
        setupFiles: ["./tests/setup.js", ...extraSetup]
    }
});

export default defineConfig({
    plugins: [ignoreVersionStamp],
    test: {
        globals: true,
        projects: [
            project("core", "node", ["tests/core/**/*.test.js"], savesNames, ["./tests/coreSetup.js"]),
            project("page", "jsdom", ["tests/*.test.js", ...savesNames])
        ],
        // The slowest tests near or pass Vitest's 5 s default under coverage on a busy machine.
        // A mutation rerun gives them longer still (scripts/mutation-run.js).
        testTimeout: Number(process.env.MUTATION_TEST_TIMEOUT_MS ?? 30_000),
        coverage: {
            provider: "v8",
            reporter: ["text", "json", "html"],
            // just under today's coverage (97.2 / 95.2 / 95.7 / 98.3), so a drop is noticed
            thresholds: {
                statements: 97,
                branches: 95,
                functions: 95,
                lines: 98
            },
            exclude: ["node_modules/", "tests/", "*.config.js", "data/"]
        }
    }
});
