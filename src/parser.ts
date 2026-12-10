// Member 1: Assembly parsing, register normalization and label resolution.
// Personal tests: src/starters/member-1-parser.ts
import {
  BRANCH_OPS, FLOAT_OPS, IMMEDIATE_OPS, LOAD_OPS, STORE_OPS,
  type Address, type Instruction, type Program, type Register,
} from "./instructions.js";

const labelPattern = /^[A-Za-z_.$][\w.$]*/;
const integerPattern = /^[+-]?(?:0x[\da-f]+|\d+)$/i;
const aliases = new Map<string, number>([
  "zero", "at", "v0", "v1", "a0", "a1", "a2", "a3", "t0", "t1", "t2", "t3", "t4",
  "t5", "t6", "t7", "s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7", "t8", "t9",
  "k0", "k1", "gp", "sp", "fp", "ra",
].map((name, index) => [name, index]));
aliases.set("s8", 30);

export class ParseError extends Error {
  constructor(readonly line: number, message: string) {
    super(`Line ${line}: ${message}`);
    this.name = "ParseError";
  }
}

function stripComment(line: string): string {
  const commentStart = line.search(/[#;]|\/\//);
  if (commentStart < 0) return line;
  const before = line.slice(0, commentStart);
  const after = line.slice(commentStart + 1);
  // A hash after a comma followed by a digit/sign is the brief's immediate prefix.
  if (line[commentStart] === "#" && /,\s*$/.test(before) && /^[+-]?\d/.test(after)) {
    return before + "#" + after.split(/[#;]|\/\//, 1)[0];
  }
  return before;
}

function register<Bank extends "int" | "fp">(token: string, bank: Bank, line: number): Register<Bank> {
  const name = token.toLowerCase();
  let index: number | undefined;
  if (bank === "int") {
    if (/^(?:r|\$)\d+$/.test(name)) index = Number(name.slice(1));
    else if (name.startsWith("$")) index = aliases.get(name.slice(1));
  } else if (/^\$?f\d+$/.test(name)) {
    index = Number(name.replace(/^\$?f/, ""));
  }
  if (index === undefined || index > 31) {
    throw new ParseError(line, `invalid ${bank === "int" ? "integer" : "floating-point"} register "${token}"`);
  }
  return { bank, index };
}

function integer(token: string, line: number): bigint {
  if (!integerPattern.test(token)) throw new ParseError(line, `invalid integer "${token}"`);
  const magnitude = BigInt(token.replace(/^[+-]/, ""));
  return token.startsWith("-") ? -magnitude : magnitude;
}

function address(token: string, line: number): Address {
  const match = /^([^()]*)\(\s*([^()]+?)\s*\)$/.exec(token);
  if (!match) throw new ParseError(line, `expected offset(base), got "${token}"`);
  const offset = match[1]?.trim() || "0";
  return { base: register(match[2]!, "int", line), offset: integer(offset, line) };
}

function matches<T extends string>(options: readonly T[], opcode: string): opcode is T {
  return options.some(option => option === opcode);
}

function parseInstruction(text: string, line: number, labels: ReadonlyMap<string, number>): Instruction {
  const opcode = (text.match(/^\S+/)?.[0] ?? "").toUpperCase();
  const operands = text.slice(opcode.length).trim().split(",").map(operand => operand.trim());
  const loc = { line, text };
  const count = matches(LOAD_OPS, opcode) || matches(STORE_OPS, opcode) ? 2 : 3;
  if (![...FLOAT_OPS, ...IMMEDIATE_OPS, ...LOAD_OPS, ...STORE_OPS, ...BRANCH_OPS].some(op => op === opcode)) {
    throw new ParseError(line, `unsupported opcode "${opcode}"`);
  }
  if (operands.length !== count || operands.some(operand => !operand)) {
    throw new ParseError(line, `expected ${count} comma-separated operands for ${opcode}`);
  }
  const [a, b, c = ""] = operands as [string, string, string?];
  if (matches(FLOAT_OPS, opcode)) {
    return { ...loc, kind: "float", opcode, dest: register(a, "fp", line), left: register(b, "fp", line), right: register(c, "fp", line) };
  }
  if (matches(IMMEDIATE_OPS, opcode)) {
    return { ...loc, kind: "immediate", opcode, dest: register(a, "int", line), source: register(b, "int", line), immediate: integer(c.replace(/^#/, ""), line) };
  }
  if (matches(LOAD_OPS, opcode)) {
    return { ...loc, kind: "load", opcode, dest: register(a, opcode.includes(".") ? "fp" : "int", line), address: address(b, line) };
  }
  if (matches(STORE_OPS, opcode)) {
    return { ...loc, kind: "store", opcode, source: register(a, opcode.includes(".") ? "fp" : "int", line), address: address(b, line) };
  }
  const target = labels.get(c);
  if (target === undefined) throw new ParseError(line, `unknown label "${c}"`);
  return { ...loc, kind: "branch", opcode: opcode as typeof BRANCH_OPS[number], left: register(a, "int", line), right: register(b, "int", line), label: c, target };
}

export function parseProgram(source: string): Program {
  const labels = new Map<string, number>();
  const pending: Array<{ text: string; line: number }> = [];
  source.replace(/^\uFEFF/, "").split(/\r\n?|\n/).forEach((raw, index) => {
    const line = index + 1;
    let text = stripComment(raw).trim();
    while (text) {
      const label = labelPattern.exec(text)?.[0];
      if (!label || !text.slice(label.length).trimStart().startsWith(":")) break;
      if (labels.has(label)) throw new ParseError(line, `duplicate label "${label}"`);
      labels.set(label, pending.length);
      text = text.slice(label.length).trimStart().slice(1).trim();
    }
    if (text) pending.push({ text, line });
  });
  return { instructions: pending.map(({ text, line }) => parseInstruction(text, line, labels)), labels };
}
