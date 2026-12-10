// Member 2: Tomasulo scheduling, operand tags and oldest-ready CDB arbitration.
// Personal tests: src/starters/member-2-tomasulo.ts; see Member 3 and 4 briefs for memory and branches.
import {
  STATION_KINDS, validateConfig, type CycleEvent, type OperandSnapshot, type SimulationEngine,
  type SimulationInput, type SimulationSnapshot, type StationKind, type Value,
} from "./contract.js";
import type { Instruction, Register } from "./instructions.js";
import { accessWidth, DataMemory, effectiveAddress, overlaps, type Access } from "./memory.js";
import { arithmetic, branchTaken, destination, event, registerKey, RegisterFile, sources, stationKind } from "./operations.js";
import { BranchPredictor } from "./predictor.js";

interface Job {
  id: number;
  pc: number;
  instruction: Instruction;
  dest: Register | null;
  operands: OperandSnapshot[];
  remaining: number | null;
  result: Value | null;
  address: bigint | null;
  predictedBy: number | null;
}
interface Slot { id: string; kind: StationKind; job: Job | null }

export class TomasuloEngine implements SimulationEngine {
  private input: SimulationInput;
  private memory: DataMemory;
  private registers: RegisterFile;
  private predictor = new BranchPredictor();
  private tags = new Map<string, string>();
  private slots: Slot[] = [];
  private branch: {id: number; next: number} | null = null;
  private memoryOwner: number | null = null;
  private events: CycleEvent[] = [];
  private nextId = 1;
  private cycle = 0;
  private pc = 0;

  constructor(input: SimulationInput) {
    validateConfig(input.config);
    this.input = input;
    this.memory = new DataMemory(input.config.cache, input.initialState.memoryBytes);
    this.registers = new RegisterFile([...input.initialState.integerRegisters], [...input.initialState.floatingRegisters]);
    this.makeSlots();
  }
  reset(input: SimulationInput): SimulationSnapshot {
    validateConfig(input.config);
    this.input = input;
    this.memory = new DataMemory(input.config.cache, input.initialState.memoryBytes);
    this.registers = new RegisterFile([...input.initialState.integerRegisters], [...input.initialState.floatingRegisters]);
    this.predictor = new BranchPredictor();
    this.tags.clear();
    this.events = [];
    this.branch = null;
    this.memoryOwner = null;
    this.cycle = this.pc = 0;
    this.nextId = 1;
    this.makeSlots();
    return this.snapshot();
  }
  private makeSlots(): void {
    this.slots = STATION_KINDS.flatMap(kind => Array.from({length: this.input.config.stationSizes[kind]}, (_, index) =>
      ({id: kind + "-" + (index + 1), kind, job: null})));
  }
  private live(): Job[] {
    return this.slots.flatMap(slot => slot.job ? [slot.job] : []).sort((a, b) => a.id - b.id);
  }
  private remove(job: Job): void {
    this.slots.find(slot => slot.job === job)!.job = null;
  }
  private halted(): boolean {
    return this.pc >= this.input.program.instructions.length && !this.slots.some(slot => slot.job);
  }
  readByte(address: bigint): number {
    return this.memory.readByte(address);
  }
  snapshot(): SimulationSnapshot {
    return {
      cycle: this.cycle,
      mode: "tomasulo",
      pc: this.pc,
      halted: this.halted(),
      queue: this.input.program.instructions.slice(this.pc).map((_, i) => this.pc + i),
      stations: this.slots.map(({id, kind, job}) => ({
        id, kind, operation: job ? {
          issueId: job.id, pc: job.pc, opcode: job.instruction.opcode, destination: job.dest,
          operands: [...job.operands], effectiveAddress: job.address, remainingCycles: job.remaining,
        } : null,
      })),
      registers: this.registers.snapshot(this.tags),
      cache: this.memory.snapshot(),
      pipeline: [],
      events: [...this.events],
    };
  }

  private bind(job: Job): void {
    job.operands = sources(job.instruction).map(reg => {
      const tag = this.tags.get(registerKey(reg));
      return tag ? {status: "waiting", tag} : {status: "ready", value: this.registers.read(reg)};
    });
    if (job.dest) this.tags.set(registerKey(job.dest), String(job.id));
  }

  private issue(): void {
    const instruction = this.input.program.instructions[this.pc];
    if (!instruction) return;
    const slot = this.slots.find(s => s.kind === stationKind(instruction) && !s.job);
    if (!slot || (instruction.kind === "branch" && this.branch)) {
      this.events.push({type: "stall", pc: this.pc, message: !slot ? "Required station or buffer is full" : "Earlier branch unresolved"});
      return;
    }
    const job: Job = {
      id: this.nextId++, pc: this.pc, instruction, dest: destination(instruction), operands: [],
      remaining: null, result: null, address: null, predictedBy: this.branch?.id ?? null,
    };
    slot.job = job;
    if (job.predictedBy === null) this.bind(job);
    this.pc++;
    this.events.push(event("issue", instruction.opcode + (job.predictedBy === null ? "" : " (waiting for branch)"), job));
    if (instruction.kind === "branch") {
      const next = this.predictor.predictsTaken(job.pc) ? instruction.target : this.pc;
      this.branch = {id: job.id, next};
      this.pc = next;
    }
  }

  // Member 4: Predicted-path instructions may occupy slots. They bind and execute
  // only after resolution, so wrong-path instructions cannot change any state.
  private resolve(job: Job, instruction: Extract<Instruction, {kind: "branch"}>, values: Value[]): void {
    const taken = branchTaken(instruction, values);
    const next = taken ? instruction.target : job.pc + 1;
    const prediction = this.branch!;
    this.predictor.update(job.pc, taken);
    this.events.push(event("branch", (taken ? "Taken" : "Not taken") + "; actual next PC " + next, job));
    for (const younger of this.live().filter(candidate => candidate.predictedBy === job.id)) {
      if (next !== prediction.next) {
        this.events.push(event("flush", "Discarded wrong-path " + younger.instruction.opcode, younger));
        this.remove(younger);
      } else {
        younger.predictedBy = null;
        this.bind(younger);
      }
    }
    if (next !== prediction.next) {
      this.pc = next;
      this.events.push(event("flush", "Redirected to PC " + next, job));
    }
    this.branch = null;
    this.remove(job);
  }

  private writeback(): void {
    const job = this.live().find(candidate => candidate.result !== null);
    if (!job) return;
    const value = job.result!;
    const tag = String(job.id);
    for (const consumer of this.live()) {
      consumer.operands = consumer.operands.map(operand =>
        operand.status === "waiting" && operand.tag === tag ? {status: "ready", value} : operand);
    }
    if (job.dest && this.tags.get(registerKey(job.dest)) === tag) {
      this.registers.write(job.dest, value);
      this.tags.delete(registerKey(job.dest));
    }
    this.events.push(event("writeback", "CDB " + tag + " = " + value, job));
    this.remove(job);
  }

  private values(job: Job): Value[] {
    return job.operands.map(operand => {
      if (operand.status !== "ready") throw new Error("Operand is still waiting");
      return operand.value;
    });
  }

  // Member 3: Keep the memory port exclusive and preserve order on conflicting bytes.
  private memoryStart(job: Job, access: Access, store: boolean): boolean {
    if (this.memoryOwner !== null) return false;
    for (const older of this.live()) {
      if (older.id >= job.id) break;
      const instruction = older.instruction;
      if (instruction.kind !== "store" && !(store && instruction.kind === "load")) continue;
      if (older.result !== null) continue; // The older load has already read its bytes.
      const base = older.operands[0];
      if (base?.status !== "ready") return false;
      const address = effectiveAddress(instruction, base.value);
      if (overlaps(access, {address, width: accessWidth(instruction)})) return false;
    }
    const plan = this.memory.plan(access.address, access.width);
    this.memoryOwner = job.id;
    job.remaining = this.input.config.instructionLatencies[job.instruction.opcode] + plan.latency;
    for (const block of plan.blocks) {
      this.events.push(event(block.hit ? "cache-hit" : "cache-miss", "Block " + block.address, job));
    }
    return true;
  }

  private startReady(): void {
    for (const job of this.live()) {
      if (job.predictedBy !== null || job.remaining !== null || job.operands.some(op => op.status === "waiting")) continue;
      const instruction = job.instruction;
      if (instruction.kind === "load" || instruction.kind === "store") {
        job.address = effectiveAddress(instruction, this.values(job)[0]!);
        if (!this.memoryStart(job, {address: job.address, width: accessWidth(instruction)}, instruction.kind === "store")) {
          this.events.push(event("stall", "Waiting for the memory port or an older memory operation", job));
          continue;
        }
      } else {
        job.remaining = this.input.config.instructionLatencies[instruction.opcode];
      }
      this.events.push(event("execute", "Started " + instruction.opcode, job));
    }
  }

  private advanceExecution(): void {
    for (const job of this.live()) {
      if (job.remaining === null || job.remaining === 0) continue;
      if (--job.remaining > 0) continue;
      const i = job.instruction;
      const values = this.values(job);
      if (i.kind === "branch") {
        this.resolve(job, i, values);
      } else if (i.kind === "load" || i.kind === "store") {
        job.result = this.memory.complete(i, job.address!, values[1]);
        this.memoryOwner = null;
        if (i.kind === "store") {
          this.events.push(event("store", "Stored at byte address " + job.address, job));
          this.remove(job);
        }
      } else {
        job.result = arithmetic(i, values);
      }
    }
  }

  step(): SimulationSnapshot {
    if (this.halted()) return this.snapshot();
    this.cycle++;
    this.events = [];
    this.writeback();
    this.advanceExecution();
    this.startReady();
    this.issue();
    return this.snapshot();
  }
}
