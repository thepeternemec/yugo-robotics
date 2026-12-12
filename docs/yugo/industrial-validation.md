# Industrial use-case testing

**Status: proposed validation protocol.** These are candidate use cases and test
requirements, not completed factory trials or supported robot configurations.

## Test one bounded workflow

Define the robot, controller, gripper, sensors, local compute, parts, fixtures,
machine interfaces, operating limits, and completion condition before testing.
Give the cell integration owner responsibility for the physical test setup and
its independent controls. Simulation and model output do not establish cell
safety or readiness for unattended operation.

| Candidate use case | Initial scope | Completion condition | Controlled variations and exceptions |
| --- | --- | --- | --- |
| Kitting — first candidate | Known components into defined tray slots | Required components in the correct slots, within agreed tolerance, with verification | Missing/duplicate part, shifted tray, changed orientation, failed grasp |
| Pick and place — first candidate | Known parts between bounded locations | Correct part at the correct destination, verified after release | Position variation, permitted lighting changes, occlusion, occupied destination |
| Machine tending — later candidate | One loading/unloading sequence with defined machine signals | Part seated and verified; next machine step permitted only by the cell's agreed signal/approval logic | Fixture occupied, part mis-seated, absent signal, machine not ready |

Start with fixed fixtures and a small part family. Expand variation only after
the nominal task passes. Machine tending requires a defined integration and
interlock test plan before physical execution.

## Baselines and experimental design

Compare with the cell's current program or manual workflow, where applicable.
Use AMP1 and an identified VLA model for the research comparison; they answer a
different question from the customer's operational baseline. A VLA may also
run locally, so do not equate VLA architecture with cloud processing.

Freeze the task definition, completion test, robot limits, calibration,
configuration, policies, and part set. Use matched starting conditions and
repeatable seeds where possible. Separate development examples from held-out
evaluation cases. Randomize method order where practical to reduce warm-up,
lighting, operator, and equipment-order effects.

Agree run count and coverage before the trial. A proposed initial engineering
screen is 30 nominal starts per method followed by predefined variation and
exception cases. This is a screening plan, not a production reliability or
safety qualification. Size later trials around the customer's required
confidence and operating envelope. Retain every started attempt, including
aborts, retries, interventions, and timeouts.

## What to measure

| Metric | Measurement boundary |
| --- | --- |
| Task success | Verified completions / all started attempts; also report first-attempt success |
| Motion time | Time spent executing robot motion; keep model and operator wait time separate |
| Complete cycle time | Agreed task-start signal to verified completion, including waits and retries |
| Authoring latency | Accepted instruction to a versioned candidate policy, before review |
| Review and changeover effort | Engineering/operator minutes and elapsed time to an accepted first good unit after a task/part change |
| Intervention load | Operator interventions / started attempts, plus minutes per intervention |
| Quality | Placement/assembly/fixture tolerances, damage, wrong-part events, and rework |
| Recovery | Outcome and elapsed time for each predefined exception; failed recovery remains a failure |
| Local operation | Endpoint inventory, blocked egress, data/log locations, and behavior after restart |

Report median and p95 timing with sample counts, plus the failed/timeout counts
and cutoff. Label timing statistics over successful episodes explicitly; do not
hide unsuccessful episodes to make the speed comparison look better. Report
good units per operating hour when assessing throughput.

The **4.3×** claim concerns founder-reported motion time on one simulated task.
Reproduce its methodology as described in the [research roadmap](research-roadmap.md#reproduce-the-speed-comparison).
Do not present it as total cycle-time improvement, a physical-cell result, or
an Apple benchmark.

## On-premises verification

Provision the required models and dependencies, then run with external egress
blocked under the agreed factory network configuration. Check all of the
following inside the boundary:

1. Instruction entry, camera processing, model inference, policy generation,
   validation, approval, execution, and operator review.
2. Robot state, policy artifacts, images, traces, logs, crash reports, and any
   telemetry or update mechanism.
3. Startup, restart, exception handling, and operator recovery without an
   external inference fallback or remote approval dependency.

Record the endpoint/process inventory, allowed local services, network rules,
and observed traffic. Run representative tasks and failure cases while blocked;
an architecture diagram alone is not verification. The public website and
pitch on Vercel are outside this robot-control system and receive no factory
policy data in the proposed architecture.

## Test sequence and acceptance

1. **Define:** sign off the task scope, baseline, operating envelope, test matrix,
   quality tolerances, timing targets, intervention limits, and stop conditions.
2. **Simulate and review:** check policy interfaces, limits, rejection paths,
   timeouts, and escalation before hardware tests.
3. **Commission:** validate the cell and interfaces under the integration
   owner's procedures; establish the permitted physical test conditions.
4. **Run nominal cases:** collect all attempts under the frozen setup.
5. **Run controlled exceptions:** use the approved test matrix; test unknown
   inputs and missing signals without bypassing the cell's independent controls.
6. **Test a changeover:** introduce one held-out part/task variant; record what
   must be retaught, edited, reviewed, and revalidated.
7. **Review acceptance:** compare against the pre-agreed thresholds and local
   operation requirement. Accept, revise and retest, or stop with reasons.

Numeric customer acceptance thresholds must be filled in before the trial.
A visually plausible demo or an average speed improvement does not substitute
for task quality, recovery, and repeatability.

## Trial report template

```text
Trial ID / date / site owner:
Task and cell scope:
Code commit / model and checkpoint / policy version:
Robot / gripper / sensors / compute / calibration:
Part-set version / held-out cases / starting conditions:
Baseline and timing definitions:
Acceptance thresholds and stop conditions:
Planned attempts / started / first-pass successes / eventual successes:
Failures / timeouts / retries / interventions:
Motion time and complete cycle time (median, p95, sample count):
Quality and damage/rework outcomes:
Authoring, review, changeover and integration effort:
Exception and recovery results:
Blocked-egress and local restart evidence:
Acceptance decision / deviations / open issues / next test:
Artifact locations and approved public summary:
```

Keep raw factory evidence in the customer's controlled environment. Commit
only approved, non-sensitive reports or synthetic examples to this public
repository. No report should be marked complete until the actual trial and
review have occurred.
