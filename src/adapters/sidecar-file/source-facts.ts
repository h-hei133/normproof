import { GRAPH_SAFETY } from "../../contracts/sidecar/graph-budget.js";

type FunctionFacts = {
  get(path: string, hash: string): readonly string[] | undefined;
  remember(path: string, hash: string, names: readonly string[]): void;
};
export const functionFacts = new WeakMap<object, FunctionFacts>();

export function createFunctionFacts(): object {
  const entries = new Map<string, { hash: string; names: readonly string[] }>();
  let retained = 0;
  const identity = {};
  functionFacts.set(identity, {
    get(path: string, hash: string): readonly string[] | undefined {
      const entry = entries.get(path);
      return entry?.hash === hash ? entry.names : undefined;
    },
    remember(path: string, hash: string, names: readonly string[]): void {
      if (entries.has(path) || entries.size >= GRAPH_SAFETY.paths) return;
      const size = names.reduce((total, name) => total + 32 + name.length * 2, 192 + path.length * 2);
      if (retained + size > 4 * 1024 * 1024) return;
      retained += size;
      entries.set(path, { hash, names });
    }
  });
  return identity;
}
