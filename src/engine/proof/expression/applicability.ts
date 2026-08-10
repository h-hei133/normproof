/**
 * Whether an obligation applies to a task.
 *
 * Before Block 3 this was a seven-literal enumeration and `norm-engine.ts` held a branch per
 * literal, so a domain whose rules applied under a new condition could not be added without editing
 * the engine — one of the two reasons decision D6 held domain breadth back.
 *
 * Applicability is decided at compile time, before any fact is collected, and
 * `validateApplicabilityExpression` is what keeps it that way: the expression may read task facts and
 * may not read evidence. That makes evaluation here total and synchronous — there is nothing to
 * await, because there is nothing to read. Compilation stays a pure function of the profile and the
 * task, which is also the cheapest form of D9's "cost must be predictable".
 */

import type { ObligationExpression } from "../../../contracts/proof/obligation-expression.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import { compareObligationValues } from "./evaluate.js";

function resolveTaskValue(
  value: Extract<ObligationExpression, { kind: "compare" }>["left"],
  task: TaskManifest
): string | number | boolean | undefined {
  switch (value.kind) {
    case "literal":
      return value.value;
    case "task":
      switch (value.fact) {
        case "allowsMutation": return task.allowsMutation;
        case "mode": return task.mode;
        case "verificationCommandCount": return task.verification.commands.length;
      }
    // An evidence-reading term cannot appear here: `validateApplicabilityExpression` rejects one.
    // Returning undefined rather than throwing keeps a hand-built expression from crashing the
    // compile step, and an unresolvable side makes the comparison false.
    default:
      return undefined;
  }
}

/**
 * Evaluates an applicability expression against declared task facts.
 *
 * An obligation whose condition does not hold is left out of the compiled document entirely, so this
 * decides membership rather than satisfaction. A condition that cannot be resolved is treated as not
 * holding: the obligation is omitted rather than admitted on an unresolved premise.
 */
export function obligationApplies(expression: ObligationExpression, task: TaskManifest): boolean {
  switch (expression.kind) {
    case "always":
      return true;

    case "compare": {
      const left = resolveTaskValue(expression.left, task);
      const right = resolveTaskValue(expression.right, task);
      if (left === undefined || right === undefined) return false;
      return compareObligationValues(left, expression.operator, right);
    }

    case "all":
      return expression.operands.every((operand) => obligationApplies(operand, task));

    case "any":
      return expression.operands.some((operand) => obligationApplies(operand, task));

    case "not":
      return !obligationApplies(expression.operand, task);

    // Evidence-reading kinds are unreachable for a validated applicability expression.
    default:
      return false;
  }
}
