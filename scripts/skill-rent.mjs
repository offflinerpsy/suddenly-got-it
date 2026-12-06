// The rent test for a skill.
//
// A skill's text is paid on every round of the session, not once. So a skill is only worth
// installing if the tokens it saves exceed the tokens its own text costs. Almost no skill states
// this, and almost no skill passes it. This prints the arithmetic for a bench file.
//
// Usage: node scripts/skill-rent.mjs <bench.jsonl> <path/to/SKILL.md> [tokensPerRoundOverride]
import { readFileSync, statSync } from "node:fs";

const [file, skillPath, override] = process.argv.slice(2);
if (!file || !skillPath) {
  console.error("usage: node scripts/skill-rent.mjs <bench.jsonl> <SKILL.md> [tokensPerRound]");
  process.exit(2);
}

// Four characters per token is the rough English ratio. Override it if you know better for your text.
// Only the body is rent: the frontmatter description is catalog metadata, not per-round context.
const bodyOf = (p) => {
  const t = readFileSync(p, "utf8");
  const end = t.indexOf("\n---", 3);
  return end < 0 ? t : t.slice(t.indexOf("\n", end + 1) + 1);
};
const tokensOf = (p) => (override ? Number(override) : Math.round(bodyOf(p).length / 4));
const skillTokens = tokensOf(skillPath);
const rows = JSON.parse(readFileSync(file, "utf8")).filter((r) => !r.error);
const num = (r, k) => (typeof r[k] === "number" ? r[k] : 0);
const sum = (rs, k) => rs.reduce((a, r) => a + num(r, k), 0);
const med = (xs) => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : 0; };

console.log("skill: " + skillPath);
console.log("  file: " + statSync(skillPath).size + " bytes");
console.log("  body: " + bodyOf(skillPath).length + " bytes, about " + skillTokens + " tokens, paid on every round of every session");
console.log("  the frontmatter is catalog metadata and is not counted as rent");
console.log("");

for (const model of [...new Set(rows.map((r) => r.model))]) {
  for (const c of [...new Set(rows.map((r) => r.case))]) {
    const without = rows.filter((r) => r.model === model && r.case === c && !r.skill);
    const withSkill = rows.filter((r) => r.model === model && r.case === c && r.skill);
    if (!without.length || !withSkill.length) continue;

    const rounds = sum(withSkill, "rounds");
    const rent = rounds * skillTokens;
    const outSaved = sum(without, "tokensOut") - sum(withSkill, "tokensOut");
    const inAdded = sum(withSkill, "tokensIn") - sum(without, "tokensIn");
    // Input the skill's own text explains, and input it does not: extra reads, extra rounds, extra results.
    const unexplained = inAdded - rent;
    const net = outSaved - inAdded;
    const breakEvenTokens = rounds ? Math.ceil(outSaved / rounds) : 0;

    console.log(model.replace("azure-", "") + " / " + c + "   (" + withSkill.length + " runs with, " + without.length + " without)");
    console.log("  rounds with the skill           " + String(rounds).padStart(7));
    console.log("  rent  (rounds x text)           " + String(rent).padStart(7) + " tokens of input");
    console.log("  input added, measured           " + String(inAdded).padStart(7) + "   of which the text explains " + rent + ", the rest " + unexplained);
    console.log("  output saved, measured          " + String(outSaved).padStart(7));
    console.log("  net                             " + String(net).padStart(7) + (net < 0 ? "   NET LOSS" : "   net gain"));
    console.log("  to break even the text must be   " + String(breakEvenTokens).padStart(7) + " tokens or less, at this many rounds");
    console.log("  verdict                          " + (net < 0 ? "costs more than it saves" : "pays for itself"));
    console.log("");
  }
}

console.log("how to read this");
console.log("  rent is unavoidable while the text sits in the context: it is re-sent every round.");
console.log("  net counts only tokens. It ignores what the answer is worth, which is the user's call.");
console.log("  the last line of each block is the design constraint: the text has to shrink to it.");
void med;
