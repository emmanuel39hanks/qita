const numbersIn = (text: string) =>
  (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => String(Number(n.replace(/,/g, ""))));

/** Numbers in the answer that do not appear in the facts. The assistant may repeat our numbers but never make its own. */
export function unknownNumbers(answer: string, facts: string): string[] {
  const known = new Set(numbersIn(facts));
  return numbersIn(answer).filter((n) => !known.has(n));
}
