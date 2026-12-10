// Member 2: Shared operand and arithmetic semantics for both execution modes.
// Personal tests: src/starters/member-2-tomasulo.ts
import type { Instruction, Register } from "./instructions.js";
import type { CycleEvent, StationKind, Value } from "./contract.js";

export function sources(i: Instruction): Register[] {
  switch (i.kind) {
    case "float": case "branch": return [i.left, i.right];
    case "immediate": return [i.source];
    case "load": return [i.address.base];
    case "store": return [i.address.base, i.source];
  }
}
export function destination(i: Instruction): Register | null {
  return "dest" in i && !(i.dest.bank === "int" && i.dest.index === 0) ? i.dest : null;
}
export function registerKey(r: Register): string {
  return r.bank + r.index;
}
export function stationKind(i: Instruction): StationKind {
  switch (i.kind) {
    case "float": return /^(ADD|SUB)/.test(i.opcode) ? "fpAdd" : "fpMulDiv";
    case "immediate": return "integer";
    default: return i.kind;
  }
}
export function arithmetic(i: Extract<Instruction, {kind: "immediate" | "float"}>, values: readonly Value[]): Value {
  if (i.kind === "immediate") {
    const base = values[0] as bigint;
    return BigInt.asIntN(64, i.opcode === "ADDI" ? base + i.immediate : base - i.immediate);
  }
  const round = i.opcode.endsWith(".S") ? Math.fround : (v: number) => v;
  const a = round(values[0] as number);
  const b = round(values[1] as number);
  switch (i.opcode.slice(0, 3)) {
    case "ADD": return round(a + b);
    case "SUB": return round(a - b);
    case "MUL": return round(a * b);
    default: return round(a / b);
  }
}
export function branchTaken(i: Extract<Instruction, {kind: "branch"}>, values: readonly Value[]): boolean {
  return i.opcode === "BEQ" ? values[0] === values[1] : values[0] !== values[1];
}
export class RegisterFile {
  constructor(private integer: bigint[], private floating: number[]) {}
  read(r: Register): Value {
    return r.bank === "int" ? this.integer[r.index]! : this.floating[r.index]!;
  }
  write(r: Register, value: Value): void {
    if (r.bank === "fp") this.floating[r.index] = value as number;
    else if (r.index !== 0) this.integer[r.index] = value as bigint;
  }
  snapshot(tags: ReadonlyMap<string, string> = new Map()) {
    return {
      integer: this.integer.map((value, index) => ({value, producerTag: tags.get("int" + index) ?? null})),
      floating: this.floating.map((value, index) => ({value, producerTag: tags.get("fp" + index) ?? null})),
    };
  }
}
export function event(type: CycleEvent["type"], message: string, op: {pc: number; id: number}): CycleEvent {
  return {type, message, pc: op.pc, issueId: op.id};
}
