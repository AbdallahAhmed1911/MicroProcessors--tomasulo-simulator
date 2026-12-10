// Member 1: Parsed instructions and the supported assembly vocabulary.
// Personal tests: src/starters/member-1-parser.ts
export const FLOAT_OPS = [
  "ADD.S", "SUB.S", "MUL.S", "DIV.S",
  "ADD.D", "SUB.D", "MUL.D", "DIV.D",
] as const;
export const IMMEDIATE_OPS = ["ADDI", "SUBI"] as const;
export const LOAD_OPS = ["LW", "LD", "L.S", "L.D"] as const;
export const STORE_OPS = ["SW", "SD", "S.S", "S.D"] as const;
export const BRANCH_OPS = ["BEQ", "BNE"] as const;
export const OPCODES = [...FLOAT_OPS, ...IMMEDIATE_OPS, ...LOAD_OPS, ...STORE_OPS, ...BRANCH_OPS] as const;

export type Opcode = typeof OPCODES[number];
export type Register<Bank extends "int" | "fp" = "int" | "fp"> = Readonly<{
  bank: Bank;
  index: number;
}>;
export type IntRegister = Register<"int">;
export type FpRegister = Register<"fp">;
export type Address = Readonly<{ base: IntRegister; offset: bigint }>;

export type Instruction = Readonly<{ line: number; text: string }> & (
  | { kind: "float"; opcode: typeof FLOAT_OPS[number]; dest: FpRegister; left: FpRegister; right: FpRegister }
  | { kind: "immediate"; opcode: typeof IMMEDIATE_OPS[number]; dest: IntRegister; source: IntRegister; immediate: bigint }
  | { kind: "load"; opcode: typeof LOAD_OPS[number]; dest: Register; address: Address }
  | { kind: "store"; opcode: typeof STORE_OPS[number]; source: Register; address: Address }
  | { kind: "branch"; opcode: typeof BRANCH_OPS[number]; left: IntRegister; right: IntRegister; label: string; target: number }
);

export interface Program {
  readonly instructions: readonly Instruction[];
  /** Labels map to zero-based instruction indices. */
  readonly labels: ReadonlyMap<string, number>;
}
