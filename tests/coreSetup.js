// Core tests must roll from a seeded source, so real randomness fails them. A test that checks the Math.random
// default replaces it with vi.spyOn.
Math.random = () => {
    throw new Error("Unseeded random in a core test: pass a seeded random from tests/helpers/random.js");
};
