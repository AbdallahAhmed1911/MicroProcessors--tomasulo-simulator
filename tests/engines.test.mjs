// Members 2–5: Engine, memory, branch recovery and pipeline acceptance tests.
// Personal browser tests: see the Member 2–5 briefs in src/starters/.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createInitialState, DEFAULT_CONFIG, InOrderEngine, parseProgram, TomasuloEngine } from "../dist/index.js";
import { BranchPredictor } from "../dist/predictor.js";
import { DataMemory } from "../dist/memory.js";

function input(source, {state = createInitialState(), latencies = {}, sizes = {}, cache = {}} = {}) {
  return {program: parseProgram(source), initialState: state, config: {
    instructionLatencies: {...DEFAULT_CONFIG.instructionLatencies, ...latencies},
    stationSizes: {...DEFAULT_CONFIG.stationSizes, ...sizes},
    cache: {...DEFAULT_CONFIG.cache, ...cache},
  }};
}
function finish(engine) {
  const trace = [];
  let snapshot = engine.snapshot();
  while (!snapshot.halted && trace.length < 600) {
    snapshot = engine.step();
    trace.push(snapshot);
  }
  assert.ok(snapshot.halted, "expected the program to halt within 600 cycles");
  return {snapshot, trace, events: trace.flatMap(cycle => cycle.events)};
}
const integers = s => s.registers.integer.map(r => r.value);
const floating = s => s.registers.floating.map(r => r.value);

test("Tomasulo preserves WAR/WAW while broadcasting the older RAW operand", () => {
  const state = createInitialState({floatingRegisters: new Map([[2,12], [3,3], [4,10], [5,5]])});
  const program = input("DIV.D F1,F2,F3\nADD.D F6,F1,F4\nADD.D F1,F4,F5\nSUB.D F8,F1,F5\nADDI R0,R0,7", {
    state, latencies: {"DIV.D": 8},
  });
  const engine = new TomasuloEngine(program);
  const zero = engine.snapshot();
  const {snapshot, events} = finish(engine);
  assert.equal(floating(snapshot)[1], 15);
  assert.equal(floating(snapshot)[6], 14);
  assert.equal(floating(snapshot)[8], 10);
  assert.equal(integers(snapshot)[0], 0n);
  assert.ok(events.findIndex(e => e.type === "writeback" && e.pc === 2) < events.findIndex(e => e.type === "writeback" && e.pc === 0));
  assert.ok(zero.stations.every(station => station.operation === null));
  assert.deepEqual(engine.step(), snapshot);
  assert.deepEqual(engine.reset(program), zero);
});

test("Tomasulo grants simultaneous CDB requests to the oldest and stalls on full stations", () => {
  const {trace} = finish(new TomasuloEngine(input("ADDI R1,R0,1\nADD.D F1,F0,F0\nADDI R2,R0,2", {
    latencies: {ADDI: 2}, sizes: {integer: 1},
  })));
  const writebacks = trace.flatMap(({cycle,events}) => events.filter(e => e.type === "writeback").map(e => [cycle,e.pc]));
  assert.deepEqual(writebacks.slice(0,2), [[5,0],[6,1]]);
  assert.ok(trace.some(s => s.events.some(e => e.type === "stall" && e.pc === 2)));
  assert.ok(trace.every(s => s.events.filter(e => e.type === "writeback").length <= 1));
});

test("memory uses little endian, signs LW, and handles an access spanning cache blocks", () => {
  const mem = new DataMemory({sizeBytes: 4,blockBytes: 4,hitLatency: 1,missPenalty: 3}, new Map());
  const [store, loadWord, loadDouble] = parseProgram("SD R1,2(R0)\nLW R2,2(R0)\nLD R3,2(R0)").instructions;
  assert.deepEqual(mem.plan(2n, 8), {blocks: [{address:0n,hit:false},{address:4n,hit:false},{address:8n,hit:false}],latency:12});
  mem.complete(store, 2n, -2n);
  assert.equal(mem.readByte(2n), 254);
  assert.equal(mem.readByte(3n), 255);
  assert.equal(mem.snapshot().length, 1);
  assert.equal(mem.plan(2n, 8).blocks.at(-1).hit, false, "earlier fills evict the final block");
  assert.equal(mem.complete(loadWord,2n), -2n);
  assert.equal(mem.complete(loadDouble,2n), -2n);
});

test("overlapping load waits for an older store with a delayed address", () => {
  const state = createInitialState({integerRegisters: new Map([[1, 0x123456789n]])});
  const source = "ADDI R3,R0,4\nSD R1,0(R3)\nLW R4,8(R0)\nLW R5,8(R0)";
  for (const Engine of [TomasuloEngine, InOrderEngine]) {
    const {snapshot,events} = finish(new Engine(input(source, {state, latencies: {ADDI: 5}})));
    assert.equal(integers(snapshot)[4], 1n);
    assert.equal(integers(snapshot)[5], 1n);
    assert.ok(events.some(e => e.type === "cache-miss") && events.some(e => e.type === "cache-hit"));
  }
});

test("younger store cannot overwrite bytes before an older delayed load", () => {
  const state = createInitialState({memoryBytes: new Map([[0n,7]]), integerRegisters: new Map([[1,99n]])});
  const source = "ADDI R3,R0,0\nLW R4,0(R3)\nSW R1,0(R0)";
  const engine = new TomasuloEngine(input(source, {state, latencies: {ADDI: 6}}));
  assert.equal(integers(finish(engine).snapshot)[4], 7n);
  assert.equal(engine.readByte(0n), 99);
});

test("two-bit counters saturate and are independent per PC", () => {
  const predictor = new BranchPredictor();
  for (let i = 0; i < 4; i++) predictor.update(2, true);
  assert.equal(predictor.state(2), 3);
  predictor.update(2, false);
  assert.equal(predictor.predictsTaken(2), true);
  predictor.update(2, false);
  assert.equal(predictor.predictsTaken(2), false);
  for (let i = 0; i < 4; i++) predictor.update(2, false);
  assert.equal(predictor.state(2), 0);
  assert.equal(predictor.state(3), 1);
});

test("wrong-path write and store leave registers, memory and cache untouched", () => {
  const source = "BEQ R0,R0,done\nADDI R1,R0,55\nSW R1,0(R0)\ndone: ADDI R2,R0,3";
  for (const Engine of [TomasuloEngine, InOrderEngine]) {
    const engine = new Engine(input(source, {latencies:{BEQ:5}}));
    const {snapshot, events} = finish(engine);
    assert.equal(integers(snapshot)[1], 0n);
    assert.equal(integers(snapshot)[2], 3n);
    assert.equal(engine.readByte(0n), 0);
    assert.deepEqual(snapshot.cache, []);
    assert.ok(events.some(e => e.type === "flush"));
    if (Engine === TomasuloEngine) assert.ok(events.some(e => e.type === "flush" && e.pc === 2));
  }
});

test("both modes run the sample loop to the same register and byte-memory state", () => {
  const sample = readFileSync(new URL("../fixtures/project-loop.asm", import.meta.url),"utf8");
  const values = new DataView(new ArrayBuffer(32));
  for (let i = 0; i < 4; i++) values.setFloat64(i * 8, i + 0.5, true);
  const state = createInitialState({floatingRegisters:new Map([[4,2],[6,1]]), memoryBytes:
    new Map(Array.from({length:32}, (_, i) => [BigInt(i),values.getUint8(i)]))});
  const cfg = input(sample,{state,latencies:{"L.D":2,"MUL.D":4,"ADD.D":2,BNE:3}});
  const engines = [new TomasuloEngine(cfg),new InOrderEngine(cfg)];
  const outcomes = engines.map(engine => finish(engine));
  const [a,b] = outcomes.map(run => run.snapshot);
  assert.deepEqual(integers(a), integers(b));
  assert.deepEqual(floating(a), floating(b));
  assert.equal(integers(a)[1],32n);
  assert.equal(floating(a)[2],8);
  for (let i = 0; i < 32; i++) {
    assert.equal(engines[0].readByte(BigInt(i)), engines[1].readByte(BigInt(i)));
    values.setUint8(i,engines[0].readByte(BigInt(i)));
  }
  assert.deepEqual([0,8,16,24].map(address => values.getFloat64(address,true)),[2,4,6,8]);
  for (const run of outcomes) assert.deepEqual(run.events.filter(e=>e.type==="branch").map(e=>e.message.startsWith("Taken")), [true,true,true,false]);
  assert.ok(outcomes[1].trace.some(s => s.pipeline.some(stage => stage.stage === "MEM" && stage.pc !== null)));
  assert.ok(outcomes[1].events.some(e => e.type === "stall" && e.message.includes("register")));
});
