// Member 1: Print the parsed project sample and the synthetic cycle-zero snapshot.
// Personal tests: src/starters/member-1-parser.ts
import { readFileSync } from "node:fs";
import { createInitialState, DEFAULT_CONFIG, parseProgram } from "../dist/index.js";
import { createCycleZeroFixture } from "../dist/fixture.js";

const program = parseProgram(readFileSync(new URL("../fixtures/project-loop.asm", import.meta.url), "utf8"));
const initialState = createInitialState({ floatingRegisters: new Map([[4, 2], [6, 1]]) });
const snapshot = createCycleZeroFixture({ program, config: DEFAULT_CONFIG, initialState });
console.log(JSON.stringify({
  instructions: program.instructions, labels: Object.fromEntries(program.labels), snapshot,
}, (_, value) => typeof value === "bigint" ? value.toString() : value, 2));
