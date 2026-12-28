# Yugo applied research roadmap

**Status: proposed research and validation work.** This document does not report
completed experiments or production readiness.

Yugo aims to turn Apple's AMP1 research into inspectable, on-premises robot
software for bounded industrial tasks. The central question is whether a local
model can author useful policies that a controlled runtime can execute
reliably, with enough quality and operating benefit to justify deployment.

## Next research question

Can the robot tell which parts of an instruction still hold after its last
move? Start with [Yugo’s path to first on RoboLab-120](robolab-120.md) and
the [12-task comparison](robolab-120-experiment.md). One model chooses
every action in simulation. The first measure is full task success.

Carry the useful checks into the [industrial protocol](industrial-validation.md)
as candidate acceptance tests. For example, a placement should leave earlier
parts in their assigned slots. Measure the time to approve a second job and
retest the first one with the local runtime.

## Foundation and research boundary

AMP1 writes and executes Python through sensing, perception, and motion
interfaces, with repeated model calls in the action loop. Yugo is exploring
local authoring followed by approved execution without live model calls in the
motion loop. That architectural change needs its own evaluation; the research
results do not establish Yugo's speed, industrial reliability, or deployment
properties. [Source: Apple's AMP project](https://apple-aiml-research.github.io/ml-amp/).

The repository's [model configuration](../models.md) includes self-hosted
OpenAI-compatible endpoints. Endpoint support alone does not demonstrate that
a local model can match the task quality of the published configuration.

## Experiments and decision gates

| Experiment | Method | Required output and decision |
| --- | --- | --- |
| Reproduce the foundation | Pin the upstream commit, simulator, task set, model, prompts, and hardware; follow the existing reproduction guide | A reproducible run manifest and results with failures retained; establish the baseline before changing the architecture |
| Evaluate local authoring | Run candidate local models on the same held-out tasks; measure task success, policy validity, authoring latency, and memory use | A feasible local configuration and documented failure envelope; revise the scope if local quality is insufficient |
| Constrain the policy | Author against an allowlisted skill interface; check inputs, state transitions, timeouts, and resource limits | Versioned policy artifacts, review records, and tests for rejection and operator escalation |
| Separate authoring and execution | Compare iterative AMP1, a suitable VLA baseline, and the proposed Yugo policy workflow under matched conditions | Separate measurements for motion time, model time, total cycle time, and task quality; identify tasks that benefit from separation |
| Test physical transfer | Move one bounded task from simulation to one defined cell | A hardware report covering nominal behavior, variation, interventions, and recovery; no simulation-only production claim |
| Prove local operation | Block external network access after provisioning and trace all policy/data paths | Evidence that authoring, processing, review, execution, logs, and restart work locally, without a hidden external fallback |

Use [the industrial protocol](industrial-validation.md) for run accounting,
acceptance criteria, and evidence retention. Keep evaluation tasks separate from
examples used to tune prompts, skills, policies, or model selection.

## Reproduce the speed comparison

Treat the founder-reported **4.3× motion-time result on one simulated task** as a
claim to reproduce. First obtain its task definition, VLA model and checkpoint,
start states, run count, policies, hardware, timing boundaries, and raw logs.
Do not fill missing methodology with assumptions or attribute the result to
Apple.

Compare matched successful episodes and also report the success rate and all
failed attempts for each method. Use the same robot limits and task completion
conditions. Report motion-time speedup separately from total cycle time,
authoring time, and review overhead. A faster successful trajectory does not by
itself establish better throughput or reliability.

## Hardware research

Evaluate the authoring machine, vision stack, and robot controller as separate
components. Apple silicon is a candidate for the local authoring/operator layer;
model support, memory requirements, latency, tooling, and end-to-end task
quality must be established before naming a supported configuration. Apple's
authorship of AMP1 does not imply Apple-silicon compatibility. Keep the
upstream Linux/NVIDIA reproduction environment documented separately.

## Release gates

1. **Research baseline:** pinned configuration, reproducible measurements, and
   traceable failures.
2. **Local prototype:** constrained policies, local model feasibility, and no
   external processing dependency in the evaluated workflow.
3. **Physical task proof:** the agreed acceptance criteria pass on the selected
   cell, including defined exception handling.
4. **Repeatability:** a new part or task variant can be introduced with measured
   review, integration, and changeover effort.

Every result should include a commit, configuration, policy version, dataset or
part-set version, run identifiers, and limitations. Keep factory-sensitive
artifacts inside the customer's environment; publish only approved summaries
or synthetic reproductions.
