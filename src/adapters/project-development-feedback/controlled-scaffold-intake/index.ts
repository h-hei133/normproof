import {
  type ControlledScaffoldIntakeInput,
  type ControlledScaffoldIntakeResult
} from "../../../contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.js";
import {
  buildControlledScaffoldInputFromAdapterIntake as buildRuntimeControlledScaffoldInputFromAdapterIntake
} from "../../../runtime/project-development-feedback/controlled-scaffold-intake.js";

export {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
  type ControlledScaffoldHostEnvelope,
  type ControlledScaffoldIntakeInput,
  type ControlledScaffoldIntakeResult,
  type ControlledScaffoldIntakeStatus
} from "../../../contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.js";

export function buildControlledScaffoldInputFromAdapterIntake(input: ControlledScaffoldIntakeInput): ControlledScaffoldIntakeResult {
  return buildRuntimeControlledScaffoldInputFromAdapterIntake(input);
}
