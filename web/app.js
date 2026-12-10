// Member 6: Local browser controls and cycle-by-cycle state rendering.
// Personal tests: src/starters/member-6-gui.ts
import {
  DEFAULT_CONFIG, InOrderEngine, OPCODES, STATION_KINDS, TomasuloEngine, createInitialState, parseProgram,
} from "/dist/index.js";

const el = id => document.getElementById(id);
const sample = await fetch("/fixtures/project-loop.asm").then(response => {
  if (!response.ok) throw new Error("Example program could not load");
  return response.text();
});
const fieldSets = [
  ["latencies", DEFAULT_CONFIG.instructionLatencies, OPCODES, {}, 1, 10000],
  ["stations-input", DEFAULT_CONFIG.stationSizes, STATION_KINDS, {
    integer: "Integer", fpAdd: "FP add/sub", fpMulDiv: "FP mul/div", branch: "Branch", load: "Load", store: "Store",
  }, 1, 128],
  ["cache-input", DEFAULT_CONFIG.cache, Object.keys(DEFAULT_CONFIG.cache), {
    sizeBytes: "Cache bytes", blockBytes: "Block bytes", hitLatency: "Hit cycles", missPenalty: "Miss penalty cycles",
  }, 0, 65536],
];

for (const [id, defaults, keys, labels, min, max] of fieldSets) {
  for (const key of keys) {
    const label = document.createElement("label");
    label.textContent = labels[key] ?? key;
    const input = document.createElement("input");
    input.type = "number";
    input.id = id + "-" + key;
    input.min = String(min);
    input.max = String(max);
    input.value = String(defaults[key]);
    label.append(input);
    el(id).append(label);
  }
}

let engine;
let program;
let timer;
let runningSteps = 0;
const history = [];
const traceWidth = 16;
let traceStart = null; // Null follows the latest cycles.
const labels = {
  IF: "Fetch", ID: "Decode", EX: "Execute", MEM: "Memory", WB: "Writeback",
  Q: "Queued / waiting", CDB: "Broadcast", BR: "Branch resolved", FL: "Flushed",
};

function traceFrame(s) {
  const cells = new Map();
  for (const {stage, pc, issueId} of s.pipeline) {
    if (issueId !== undefined) cells.set(issueId, {pc, phase: stage});
  }
  for (const {operation} of s.stations) {
    if (!operation) continue;
    const {issueId, pc, remainingCycles, effectiveAddress} = operation;
    const phase = remainingCycles === null ? "Q" : effectiveAddress === null ? "EX" : "MEM";
    cells.set(issueId, {pc, phase});
  }
  for (const {type, issueId, pc} of s.events) {
    if (issueId === undefined || pc === undefined) continue;
    const phase = type === "flush" ? "FL" : type === "branch" ? "BR" : type === "store" ? "MEM" :
      type === "writeback" && s.mode === "tomasulo" ? "CDB" : null;
    if (phase && !(type === "flush" && cells.get(issueId)?.phase === "BR")) {
      cells.set(issueId, {pc, phase});
    }
  }
  return {cycle: s.cycle, cells};
}

function renderTrace(s) {
  if (history.at(-1)?.cycle !== s.cycle && s.cycle > 0) {
    history.push(traceFrame(s));
  }
  const phases = s.mode === "in-order" ? ["IF","ID","EX","MEM","WB","BR","FL"] :
    ["Q","EX","MEM","CDB","BR","FL"];
  el("trace-legend").replaceChildren(...phases.map(phase => {
    const key = document.createElement("span");
    key.dataset.phase = phase;
    key.textContent = labels[phase];
    return key;
  }));
  renderTraceWindow();
}

function latestTraceStart() {
  return Math.max(0, history.length - traceWidth);
}

function renderTraceWindow() {
  const latest = latestTraceStart();
  const start = traceStart ?? latest;
  const visible = history.slice(start, start + traceWidth);
  el("trace-first").disabled = el("trace-older").disabled = start === 0;
  el("trace-newer").disabled = start >= latest;
  el("trace-latest").disabled = traceStart === null || !history.length;
  el("trace-cycle").disabled = el("trace-go").disabled = !history.length;
  el("trace-cycle").max = String(history.length);
  el("trace-range").textContent = visible.length
    ? "Cycles " + visible[0].cycle + "–" + visible.at(-1).cycle + " of " + history.length
    : "";
  const jobs = new Map();
  for (const frame of visible) {
    for (const [id, {pc}] of frame.cells) jobs.set(id, pc);
  }
  table("trace", ["Instruction", ...visible.map(frame => String(frame.cycle))],
    [...jobs].sort(([a], [b]) => a - b).map(([id, pc]) => [
      "#" + id + " · " + program.instructions[pc]?.text,
      ...visible.map(frame => frame.cells.get(id)?.phase ?? ""),
    ]), "Step or run to record instruction activity.");
  for (const cell of el("trace").querySelectorAll("tbody td:not(:first-child)")) {
    if (!cell.textContent) continue;
    cell.dataset.phase = cell.textContent;
    cell.title = labels[cell.textContent];
  }
}

function showTrace(start) {
  traceStart = start === null ? null : Math.max(0, Math.min(start, latestTraceStart()));
  renderTraceWindow();
}

function fieldValues(id, keys) {
  return Object.fromEntries(keys.map(key => {
    const field = el(id + "-" + key);
    if (field.value === "" || !field.checkValidity()) throw new Error("Invalid setting: " + key);
    return [key, Number(field.value)];
  }));
}

function seeds(id, keyPattern, parseKey, parseValue) {
  const values = new Map();
  for (const [index, raw] of el(id).value.split(/\r?\n/).entries()) {
    if (!raw.trim()) continue;
    const fields = raw.trim().split(/\s*=\s*/);
    const [key, value] = fields;
    if (fields.length !== 2 || !keyPattern.test(key) || !value.trim()) {
      throw new Error(id + ", line " + (index + 1) + ": expected key=value");
    }
    const parsedKey = parseKey(key);
    if (values.has(parsedKey)) throw new Error(id + ": duplicate entry " + key);
    values.set(parsedKey, parseValue(value.trim()));
  }
  return values;
}

function readInputs() {
  const integer = value => {
    if (!/^[+-]?(?:\d+|0x[0-9a-f]+)$/i.test(value)) throw new Error("Invalid integer: " + value);
    const n = BigInt(value.replace(/^[+-]/, ""));
    return value.startsWith("-") ? -n : n;
  };
  return {
    program: parseProgram(el("assembly").value),
    config: {
      instructionLatencies: fieldValues("latencies", OPCODES),
      stationSizes: fieldValues("stations-input", STATION_KINDS),
      cache: fieldValues("cache-input", Object.keys(DEFAULT_CONFIG.cache)),
    },
    initialState: createInitialState({
      integerRegisters: seeds("ireg", /^r\d+$/i, key => Number(key.slice(1)), integer),
      floatingRegisters: seeds("freg", /^f\d+$/i, key => Number(key.slice(1)), value => {
        const n = Number(value);
        if (!Number.isFinite(n)) throw new Error("Invalid floating-point seed: " + value);
        return n;
      }),
      memoryBytes: seeds("memory", /^(?:\d+|0x[0-9a-f]+)$/i, integer, value => Number(integer(value))),
    }),
  };
}

function setError(message = "") {
  el("error").textContent = message;
  el("error").hidden = !message;
}

function table(id, headers, rows, empty = "Empty") {
  const host = el(id);
  if (!rows.length) {
    host.textContent = empty;
    return;
  }
  const t = document.createElement("table");
  const heading = t.createTHead().insertRow();
  for (const h of headers) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = h;
    heading.append(cell);
  }
  const body = t.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const value of row) tr.insertCell().textContent = value == null ? "—" : String(value);
  }
  let scroll = host.querySelector(".table-scroll");
  if (!scroll) {
    scroll = document.createElement("div");
    scroll.className = "table-scroll";
    scroll.tabIndex = 0;
    host.replaceChildren(scroll);
  }
  const left = scroll.scrollLeft;
  const top = scroll.scrollTop;
  const follow = id === "trace" && scroll.scrollWidth - scroll.clientWidth - left <= 1;
  scroll.replaceChildren(t);
  scroll.scrollLeft = follow ? scroll.scrollWidth : left;
  scroll.scrollTop = top;
}

function render(s) {
  el("cycle").textContent = "Cycle " + s.cycle;
  el("position").textContent = (s.mode === "tomasulo" ? "Tomasulo" : "Regular pipeline") + " · Next PC " + s.pc;
  el("step").disabled = s.halted || !!timer;
  el("run").disabled = s.halted;
  el("status").textContent = s.halted ? "Halted" : timer ? "Running" : "Ready to step";
  el("status").dataset.state = s.halted ? "halted" : timer ? "running" : "ready";
  renderTrace(s);
  el("station-panel").hidden = s.mode !== "tomasulo";
  el("pipeline-panel").hidden = s.mode !== "in-order";
  if (s.mode === "tomasulo") {
    el("station-count").textContent = s.stations.filter(slot => slot.operation).length + " / " + s.stations.length + " occupied";
    table("station-view", ["Station", "Issue", "PC", "Op", "Operands", "Address", "Cycles"],
      s.stations.map(({id, operation: op}) => [id, op?.issueId, op?.pc, op?.opcode,
        op?.operands.map(p => p.status === "ready" ? String(p.value) : "tag " + p.tag).join(", "),
        op?.effectiveAddress, op?.remainingCycles]));
  } else {
    table("pipeline-view", ["Stage", "PC", "Instruction"], s.pipeline.map(({stage, pc}) =>
      [stage, pc, pc === null ? null : program.instructions[pc]?.text]));
  }
  table("integer-view", ["Register", "Value", "Tag"], s.registers.integer.map((r, i) => ["R" + i, r.value, r.producerTag]));
  table("float-view", ["Register", "Value", "Tag"], s.registers.floating.map((r, i) => ["F" + i, r.value, r.producerTag]));
  el("cache-count").textContent = s.cache.length + (s.cache.length === 1 ? " resident block" : " resident blocks");
  table("cache-view", ["Block address", "Bytes (hex)"], s.cache.map(line => ["0x" + line.blockAddress.toString(16).toUpperCase(),
    line.bytes.map(byte => byte.toString(16).padStart(2, "0")).join(" ")]));
  const queue = s.queue.slice(0, 100).map(pc => [pc, program.instructions[pc]?.text]);
  if (s.queue.length > queue.length) queue.push(["…", (s.queue.length - queue.length) + " more"]);
  table("queue-view", ["PC", "Instruction"], queue);
  const list = document.createElement("ul");
  for (const e of s.events) {
    const li = document.createElement("li");
    li.textContent = e.type + (e.pc === undefined ? "" : " · PC " + e.pc) + " · " + e.message;
    list.append(li);
  }
  el("events").replaceChildren(s.events.length ? list : "No events.");
}

function pause() {
  clearInterval(timer);
  timer = undefined;
  el("run").textContent = "Run";
}
function initialize() {
  pause();
  setError();
  try {
    const input = readInputs();
    if (!input.program.instructions.length) throw new Error("Enter at least one instruction");
    program = input.program;
    engine = el("mode").value === "tomasulo" ? new TomasuloEngine(input) : new InOrderEngine(input);
    history.length = 0;
    traceStart = null;
    el("trace-cycle").value = "";
    render(engine.snapshot());
  } catch (error) {
    engine = undefined;
    el("step").disabled = el("run").disabled = true;
    el("status").textContent = "Fix the input and reset";
    setError(error.message);
  }
}
function step() {
  try {
    const s = engine.step();
    if (s.halted) pause();
    render(s);
  } catch (error) {
    pause();
    el("step").disabled = el("run").disabled = true;
    el("status").textContent = "Run stopped";
    setError(error.message);
  }
}

function loadSample() {
  el("assembly").value = sample;
  el("ireg").value = "";
  el("freg").value = "F4=2\nF6=1";
  el("memory").value = "";
  initialize();
}
el("sample").addEventListener("click", loadSample);
el("reset").addEventListener("click", initialize);
el("mode").addEventListener("change", initialize);
el("trace-first").addEventListener("click", () => showTrace(0));
el("trace-older").addEventListener("click", () => showTrace((traceStart ?? latestTraceStart()) - traceWidth));
el("trace-newer").addEventListener("click", () => {
  const next = (traceStart ?? latestTraceStart()) + traceWidth;
  showTrace(next >= latestTraceStart() ? null : next);
});
el("trace-latest").addEventListener("click", () => showTrace(null));
el("trace-jump").addEventListener("submit", e => {
  e.preventDefault();
  showTrace(Number(el("trace-cycle").value) - 1);
});
el("step").addEventListener("click", step);
el("run").addEventListener("click", () => {
  if (timer) {
    pause();
    render(engine.snapshot());
    return;
  }
  runningSteps = 0;
  timer = setInterval(() => {
    if (++runningSteps > 10000) {
      pause();
      render(engine.snapshot());
      setError("Paused after 10,000 cycles. Check for a long or infinite loop.");
      return;
    }
    step();
  }, 80);
  el("run").textContent = "Pause";
  render(engine.snapshot());
});
el("file").addEventListener("change", async () => {
  const file = el("file").files[0];
  if (!file) return;
  try {
    el("assembly").value = await file.text();
    initialize();
  } catch {
    setError("Could not read the selected file.");
  } finally {
    el("file").value = "";
  }
});
loadSample();
