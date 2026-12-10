// Member 1: Shared engine input, state, and snapshot contracts.
// Personal tests: src/starters/member-1-parser.ts
import { OPCODES, type Opcode, type Program, type Register } from "./instructions.js";

export type Mode = "tomasulo" | "in-order";
export const STATION_KINDS = ["integer", "fpAdd", "fpMulDiv", "branch", "load", "store"] as const;
export type StationKind = typeof STATION_KINDS[number];
export type Value = bigint | number;

export interface SimulationConfig {
  readonly instructionLatencies: Readonly<Record<Opcode, number>>;
  readonly stationSizes: Readonly<Record<StationKind, number>>;
  readonly cache: Readonly<{
    sizeBytes: number;
    blockBytes: number;
    hitLatency: number;
    missPenalty: number;
  }>;
}

// Sample defaults for development. Timing policies are owned by the engines.
export const DEFAULT_CONFIG: SimulationConfig = Object.freeze({
  instructionLatencies: Object.freeze(
    Object.fromEntries(OPCODES.map(opcode => [opcode, 1])) as Record<Opcode, number>,
  ),
  stationSizes: Object.freeze({ integer: 2, fpAdd: 3, fpMulDiv: 2, branch: 1, load: 3, store: 3 }),
  cache: Object.freeze({ sizeBytes: 64, blockBytes: 16, hitLatency: 1, missPenalty: 8 }),
});

export function validateConfig(config: SimulationConfig): void {
  function requireInteger(label: string, value: number, minimum: number): void {
    if (!Number.isSafeInteger(value) || value < minimum) {
      throw new RangeError(`${label} must be a safe integer >= ${minimum}`);
    }
  }
  for (const opcode of OPCODES) requireInteger(`${opcode} latency`, config.instructionLatencies[opcode], 1);
  for (const kind of STATION_KINDS) requireInteger(`${kind} size`, config.stationSizes[kind], 1);
  const { sizeBytes, blockBytes, hitLatency, missPenalty } = config.cache;
  requireInteger("Cache size in bytes", sizeBytes, 1);
  requireInteger("Cache block size in bytes", blockBytes, 1);
  requireInteger("Cache hit latency", hitLatency, 1);
  requireInteger("Cache miss penalty", missPenalty, 0);
  if (sizeBytes % blockBytes !== 0) {
    throw new RangeError("Cache size must be a positive multiple of the block size");
  }
}

export interface InitialState {
  readonly integerRegisters: readonly bigint[];
  readonly floatingRegisters: readonly number[];
  readonly memoryBytes: ReadonlyMap<bigint, number>;
}

export interface InitialStateInput {
  readonly integerRegisters?: ReadonlyMap<number, bigint>;
  readonly floatingRegisters?: ReadonlyMap<number, number>;
  readonly memoryBytes?: ReadonlyMap<bigint, number>;
}

export function createInitialState(input: InitialStateInput = {}): InitialState {
  const integerRegisters = Array<bigint>(32).fill(0n);
  const floatingRegisters = Array<number>(32).fill(0);
  const memoryBytes = new Map<bigint, number>();

  function checkRegister(index: number): void {
    if (!Number.isInteger(index) || index < 0 || index >= 32) {
      throw new RangeError(`Register index ${index} must be between 0 and 31`);
    }
  }
  for (const [index, value] of input.integerRegisters ?? []) {
    checkRegister(index);
    if (index === 0 && value !== 0n) throw new RangeError("R0 must remain zero");
    integerRegisters[index] = BigInt.asIntN(64, value);
  }
  for (const [index, value] of input.floatingRegisters ?? []) {
    checkRegister(index);
    floatingRegisters[index] = value;
  }
  for (const [address, value] of input.memoryBytes ?? []) {
    if (address < 0n || !Number.isInteger(value) || value < 0 || value > 255) {
      throw new RangeError("Memory seeds require a nonnegative address and a byte from 0 to 255");
    }
    memoryBytes.set(address, value);
  }
  return { integerRegisters, floatingRegisters, memoryBytes };
}

export interface SimulationInput {
  readonly program: Program;
  readonly config: SimulationConfig;
  readonly initialState: InitialState;
}

export type OperandSnapshot =
  | Readonly<{ status: "ready"; value: Value }>
  | Readonly<{ status: "waiting"; tag: string }>;

export interface StationSnapshot {
  readonly id: string;
  readonly kind: StationKind;
  readonly operation: Readonly<{
    issueId: number;
    pc: number;
    opcode: Opcode;
    destination: Register | null;
    operands: readonly OperandSnapshot[];
    effectiveAddress: bigint | null;
    remainingCycles: number | null;
  }> | null;
}

export interface RegisterSnapshot<T extends Value> {
  readonly value: T;
  readonly producerTag: string | null;
}

export interface CacheLineSnapshot {
  readonly blockAddress: bigint;
  readonly bytes: readonly number[];
  readonly dirty: boolean;
}

export interface CycleEvent {
  readonly type: "issue" | "execute" | "writeback" | "store" | "stall" | "cache-hit" | "cache-miss" | "branch" | "flush";
  readonly message: string;
  readonly pc?: number;
  readonly issueId?: number;
}

export interface SimulationSnapshot {
  readonly cycle: number;
  readonly mode: Mode;
  readonly pc: number;
  readonly halted: boolean;
  readonly queue: readonly number[];
  readonly stations: readonly StationSnapshot[];
  readonly registers: Readonly<{
    integer: readonly RegisterSnapshot<bigint>[];
    floating: readonly RegisterSnapshot<number>[];
  }>;
  readonly cache: readonly CacheLineSnapshot[];
  readonly pipeline: readonly Readonly<{ stage: string; pc: number | null; issueId?: number }>[];
  readonly events: readonly CycleEvent[];
}

export interface SimulationEngine {
  /** Initialize a fresh run at cycle 0. Own a copy of any state you mutate. */
  reset(input: SimulationInput): SimulationSnapshot;
  /** Advance one cycle, or return the final snapshot if already halted. */
  step(): SimulationSnapshot;
  /** Read the current cycle without advancing. Previously returned snapshots stay stable. */
  snapshot(): SimulationSnapshot;
}
