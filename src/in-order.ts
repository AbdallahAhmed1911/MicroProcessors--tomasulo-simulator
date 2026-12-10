// Member 5: Five-stage in-order pipeline with interlocks and no forwarding.
// Personal tests: src/starters/member-5-in-order.ts
import { validateConfig, type CycleEvent, type SimulationEngine, type SimulationInput, type SimulationSnapshot, type Value } from "./contract.js";
import type { Instruction } from "./instructions.js";
import { accessWidth, DataMemory, effectiveAddress } from "./memory.js";
import { arithmetic, branchTaken, destination, event, registerKey, RegisterFile, sources } from "./operations.js";

interface Entry {
  id: number;
  pc: number;
  instruction: Instruction;
  values: Value[];
  remaining: number;
  address: bigint | null;
  result: Value | null;
}
const STAGES = ["IF", "ID", "EX", "MEM", "WB"] as const;
type Stage = typeof STAGES[number];

export class InOrderEngine implements SimulationEngine {
  private input: SimulationInput;
  private memory: DataMemory;
  private registers: RegisterFile;
  private stages: Record<Stage, Entry | null> = {IF: null, ID: null, EX: null, MEM: null, WB: null};
  private events: CycleEvent[] = [];
  private cycle = 0;
  private pc = 0;
  private nextId = 1;

  constructor(input: SimulationInput) {
    validateConfig(input.config);
    this.input = input;
    this.memory = new DataMemory(input.config.cache, input.initialState.memoryBytes);
    this.registers = new RegisterFile([...input.initialState.integerRegisters], [...input.initialState.floatingRegisters]);
  }
  reset(input: SimulationInput): SimulationSnapshot {
    validateConfig(input.config);
    this.input = input;
    this.memory = new DataMemory(input.config.cache, input.initialState.memoryBytes);
    this.registers = new RegisterFile([...input.initialState.integerRegisters], [...input.initialState.floatingRegisters]);
    this.stages = {IF: null, ID: null, EX: null, MEM: null, WB: null};
    this.events = [];
    this.cycle = this.pc = 0;
    this.nextId = 1;
    return this.snapshot();
  }
  private halted(): boolean {
    return this.pc >= this.input.program.instructions.length && !STAGES.some(stage => this.stages[stage]);
  }
  readByte(address: bigint): number {
    return this.memory.readByte(address);
  }
  snapshot(): SimulationSnapshot {
    return {
      cycle: this.cycle, mode: "in-order", pc: this.pc, halted: this.halted(),
      queue: this.input.program.instructions.slice(this.pc).map((_, index) => this.pc + index),
      stations: [], registers: this.registers.snapshot(), cache: this.memory.snapshot(),
      pipeline: STAGES.map(stage => {
        const entry = this.stages[stage];
        return entry ? {stage, pc: entry.pc, issueId: entry.id} : {stage, pc: null};
      }),
      events: [...this.events],
    };
  }
  private writeback(): void {
    const entry = this.stages.WB;
    if (!entry) return;
    const dest = destination(entry.instruction);
    if (dest && entry.result !== null) {
      this.registers.write(dest, entry.result);
      this.events.push(event("writeback", "Wrote " + entry.result, entry));
    }
    this.stages.WB = null;
  }
  private advanceMemory(): void {
    const entry = this.stages.MEM;
    if (!entry || --entry.remaining > 0) return;
    const i = entry.instruction;
    if (i.kind === "load" || i.kind === "store") {
      entry.result = this.memory.complete(i, entry.address!, entry.values[1]);
      if (i.kind === "store") this.events.push(event("store", "Stored at byte address " + entry.address, entry));
    }
    this.stages.WB = entry;
    this.stages.MEM = null;
  }
  private advanceExecute(): void {
    const entry = this.stages.EX;
    if (!entry) return;
    const i = entry.instruction;
    if (entry.remaining > 0 && --entry.remaining === 0) {
      if (i.kind === "float" || i.kind === "immediate") entry.result = arithmetic(i, entry.values);
      if (i.kind === "branch") {
        const taken = branchTaken(i, entry.values);
        this.events.push(event("branch", taken ? "Taken" : "Not taken", entry));
        if (taken) {
          this.pc = i.target;
          for (const stage of ["ID", "IF"] as const) {
            const younger = this.stages[stage];
            if (younger) this.events.push(event("flush", "Discarded wrong-path " + younger.instruction.opcode, younger));
          }
          this.stages.IF = this.stages.ID = null;
          this.events.push(event("flush", "Redirected to PC " + this.pc, entry));
        }
      }
    }
    if (entry.remaining !== 0 || this.stages.MEM) return;
    entry.remaining = 1;
    if (i.kind === "load" || i.kind === "store") {
      entry.address = effectiveAddress(i, entry.values[0]!);
      const plan = this.memory.plan(entry.address, accessWidth(i));
      entry.remaining = plan.latency;
      for (const block of plan.blocks) {
        this.events.push(event(block.hit ? "cache-hit" : "cache-miss", "Block " + block.address, entry));
      }
    }
    this.stages.MEM = entry;
    this.stages.EX = null;
  }
  private advanceDecode(): void {
    const entry = this.stages.ID;
    if (!entry) return;
    if (this.stages.EX) {
      this.events.push(event("stall", "EX stage is occupied", entry));
      return;
    }
    const operands = sources(entry.instruction);
    for (const older of [this.stages.MEM, this.stages.WB]) {
      const dest = older && destination(older.instruction);
      if (dest && operands.some(reg => registerKey(reg) === registerKey(dest))) {
        this.events.push(event("stall", "Waiting for register writeback", entry));
        return;
      }
    }
    entry.values = operands.map(reg => this.registers.read(reg));
    entry.remaining = this.input.config.instructionLatencies[entry.instruction.opcode];
    this.stages.EX = entry;
    this.stages.ID = null;
    this.events.push(event("execute", "Entered EX", entry));
  }
  private advanceFetch(): void {
    if (!this.stages.ID) {
      this.stages.ID = this.stages.IF;
      this.stages.IF = null;
    }
    const instruction = this.input.program.instructions[this.pc];
    if (this.stages.IF || !instruction) return;
    const entry: Entry = {
      id: this.nextId++, pc: this.pc++, instruction, remaining: 0, values: [], address: null, result: null,
    };
    this.stages.IF = entry;
    this.events.push(event("issue", "Fetched " + instruction.opcode, entry));
  }
  step(): SimulationSnapshot {
    if (this.halted()) return this.snapshot();
    this.cycle++;
    this.events = [];
    this.writeback();
    this.advanceMemory();
    this.advanceExecute();
    this.advanceDecode();
    this.advanceFetch();
    return this.snapshot();
  }
}
