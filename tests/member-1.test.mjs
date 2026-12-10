// Member 1: Parser and shared contract acceptance checks.
// Personal tests: src/starters/member-1-parser.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createInitialState, DEFAULT_CONFIG, OPCODES, parseProgram, ParseError, validateConfig } from "../dist/index.js";
import { createCycleZeroFixture } from "../dist/fixture.js";

const load = name => readFileSync(new URL("../fixtures/" + name, import.meta.url), "utf8");
const project = load("project-loop.asm");

test("project sample resolves its backward branch", () => {
  const program = parseProgram(project);
  assert.deepEqual(program.instructions.map(i => i.opcode), ["ADDI","ADDI","L.D","MUL.D","ADD.D","S.D","ADDI","BNE"]);
  assert.equal(program.labels.get("LOOP"), 2);
  assert.equal(program.instructions[7].target, 2);
  assert.equal(program.instructions[7].line, 9);
  assert.equal(program.instructions[6].immediate, 8n);
  assert.deepEqual(program.instructions[2].address, { base: { bank: "int", index: 1 }, offset: 0n });
  assert.deepEqual(program.instructions[2].dest, { bank: "fp", index: 0 });
});

test("lecture aliases, plain immediates, comments and both branch directions", () => {
  const { instructions } = parseProgram(load("lecture-loop.asm"));
  assert.deepEqual(instructions[0].left, { bank: "int", index: 17 });
  assert.equal(instructions[0].target, 4);
  assert.equal(instructions[1].address.offset, 36n);
  assert.deepEqual(instructions[1].dest, { bank: "int", index: 8 });
  assert.equal(instructions[2].immediate, -1n);
  assert.equal(instructions[3].target, 1);
});

test("every current mnemonic parses", () => {
  const source = OPCODES.map(op => op + " " + (
    ["BEQ","BNE"].includes(op) ? "R1,R2,end" :
    ["ADDI","SUBI"].includes(op) ? "$31,$0,#-0x10" :
    /^[LS][WD]$/.test(op) ? "R2,-4(R1)" : /^[LS]\./.test(op) ? "$f2,($s1)" : "F1,F2,F3"
  )).join("\n") + "\nend:";
  const { instructions } = parseProgram(source);
  assert.deepEqual(instructions.map(i => i.opcode), OPCODES);
  assert.equal(instructions.find(i => i.opcode === "SUBI").immediate, -16n);
  assert.equal(instructions.at(-1).target, OPCODES.length);
});

test("malformed source reports its line and reason", () => {
  for (const [source, line, reason] of [
    ["\nADDI R32,R0,#1",2,/invalid integer register/],
    ["L.D R1,0(R2)",1,/invalid floating-point register/],
    ["ADD.D F1,F2",1,/3 comma-separated operands/],
    ["LW R1,4(F0)",1,/invalid integer register/],
    ["LW R1,R2",1,/expected offset/],
    ["ADDI R1,R0,1.5",1,/invalid integer/],
    ["J missing",1,/unsupported opcode/],
    ["BNE R1,R2,missing",1,/unknown label/],
    ["again:\nagain:",2,/duplicate label/],
  ]) {
    assert.throws(() => parseProgram(source), err => err instanceof ParseError && err.line === line && reason.test(err.message));
  }
});

test("configuration and initial state validate cache, register banks and bytes", () => {
  validateConfig(DEFAULT_CONFIG);
  assert.throws(() => validateConfig({ ...DEFAULT_CONFIG, cache: { ...DEFAULT_CONFIG.cache, blockBytes: 7 } }), /multiple/);
  assert.throws(() => validateConfig({ ...DEFAULT_CONFIG, instructionLatencies: { ...DEFAULT_CONFIG.instructionLatencies, LW: 0 } }), /LW latency/);
  const state = createInitialState({
    integerRegisters: new Map([[1, 0x8000000000000000n]]),
    floatingRegisters: new Map([[1, 0.25]]),
    memoryBytes: new Map([[8n, 255]]),
  });
  assert.equal(state.integerRegisters.length, 32);
  assert.equal(state.floatingRegisters.length, 32);
  assert.equal(state.integerRegisters[0], 0n);
  assert.equal(state.integerRegisters[1], -0x8000000000000000n);
  assert.equal(state.floatingRegisters[1], 0.25);
  assert.equal(state.memoryBytes.get(8n), 255);
  assert.throws(() => createInitialState({ integerRegisters: new Map([[0, 1n]]) }), /R0/);
  assert.throws(() => createInitialState({ memoryBytes: new Map([[0n, 256]]) }), /byte/);
});

test("cycle-zero fixture has an empty cache and stations", () => {
  const snapshot = createCycleZeroFixture({ program: parseProgram(project), config: DEFAULT_CONFIG, initialState: createInitialState() });
  assert.equal(snapshot.cycle, 0);
  assert.deepEqual(snapshot.queue, [0,1,2,3,4,5,6,7]);
  assert.equal(snapshot.stations.length, 14);
  assert.ok(snapshot.stations.every(station => station.operation === null));
  assert.deepEqual(snapshot.cache, []);
});
