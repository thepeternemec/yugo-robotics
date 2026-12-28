# Does tracking each part help a robot finish the job?

[Research direction](robolab-120.md) · [Runner](../robolab.md) · [NVIDIA submission rules](https://huggingface.co/spaces/nvidia/robolab-leaderboard/blob/main/instructions.md)

**Proposed experiment.** Only the existing AMP1 baseline can run today. The Yugo observation tool is future work. The thresholds below are proposed engineering decisions, independent of NVIDIA’s eligibility rules.

## Start with the baseline

Use this repository on Linux with an NVIDIA GPU. Follow steps 1–6 of the [quickstart](../quickstart.md) from this checkout, skipping its Apple clone command. Keep the [RoboLab v0.3.1 pin](../reproducibility.md), Isaac Sim 5.0.0, Isaac Lab 2.2.0 and stock physics, sensors and poses. Verify subtask scoring is on. The example uses the [paper configuration](../reproducing-the-paper.md) and requires [Gemini API access](../models.md). Model calls may incur charges.

```bash
uv run amp doctor --model gemini-4-argon
uv run amp eval robolab --harness amp1_basic --prompt amp1 \
  --model gemini-4-argon --reasoning high --instruction-type default \
  --task BananaInBowlTask --num-runs 2 --gpus auto --output runs/yugo-smoke
```

Check both episodes in the [merged results](../robolab.md#where-results-go), their videos and their [agent traces](../../src/amp/trace/reader.py). Confirm that the policy sees only the instruction, permitted observations and budgets. Check for task names, evaluation feedback or simulator details leaking through prompts, tools, filenames or errors. Keep the smoke test separate.

## A 12-task development set

Use every task from these six [scene files](https://github.com/NVlabs/RoboLab/blob/9db0aaf09d9fe5d4f37b168320788258c7012463/robolab/tasks/_metadata/task_table.csv). They include contrasting instructions in the same scene, difficult grasps and multi-object outcomes. The set has seven simple tasks, four moderate tasks and one complex task. We chose it after looking at public results, so use it only for development.

| Scene | What to inspect |
| --- | --- |
| `banana_bowl` | Does the extra work disrupt a simple transfer? |
| `bowls_2_table` | Does reversing the instruction reverse which bowl moves? |
| `cooking_table` | Can the model distinguish selecting the wrong utensil from failing to lift the right one? |
| `food_packing` | Does the model maintain the right object-to-container assignments? |
| `cartons_on_box` | Do earlier placements survive later moves? |
| `mugs4_measuringcup_drill_bowl` | Can the same policy pick, orient and stack, including when another object blocks the view? |

Run the baseline below before developing the tool. Reserve a fresh output directory for each configuration. Task IDs belong to the evaluator only.

```bash
uv run amp eval robolab --harness amp1_basic --prompt amp1 \
  --model gemini-4-argon --reasoning high --instruction-type default \
  --task BananaInBowlTask \
  --task BowlStackingLeftOnRightTask,BowlStackingRightOnLeftTask \
  --task CookingClearPlateTask,CookingPickPastaToolTask,PickOrangeObjectTask \
  --task FoodPackingByColorTask,RecycleCartonsOnBoxTask \
  --task PickDrillTask,ReorientAllMugsTask,ReorientRedMugTask,StackWhiteMugsTask \
  --num-runs 5 --gpus auto --output runs/yugo-baseline-12
```

**First deliverable** — a table of 60 attempts. For each failure, link the first video frame where the outcome diverged from the intent. Record the model’s next decision. Label wrong target, missed grasp, slip, disturbed placement, premature finish, timeout or unknown. Keep the observation separate from the suspected cause.

## Test one change

**A · Control.** Use the [basic harness](../../src/amp/harnesses/amp1_basic/manifest.json) and its ordinary tool history.

**B · Candidate.** Add a read-only observation tool to the [agent loop](../../src/amp/agents/loop.py). Index the model’s intended relation by an episode-local object reference. Retrieve earlier and current image regions, observation times, depth and gripper readings together. Allow the model to record uncertainty. The tool has no motion interface and cannot trigger retries or edit actions.

Keep the same model revision, reasoning effort, general instructions, views, motion tools and caps on calls, images, tokens, steps and wall time. Charge retrieved views to the image budget. Expose only the additional tool documentation in B. Once B exists, run both conditions afresh, alternating their order across tasks. Keep the exploratory 60 attempts separate.

- **Primary measure** — full successes out of 60 per condition. Report wins and losses by task. Only count individual recoveries and regressions where the initial scene and instruction match, verified offline. Equal episode numbers and [seeds](../reproducibility.md#seeds) alone are insufficient.
- **Cost** — record model calls, wall seconds, simulated motion seconds, timeouts and cost per completed task, including failed attempts in total cost. Report median and p95 wall time across all attempts. The simulator pauses during deliberation.
- **Advance** if B finishes at least three more episodes overall, improves at least two scenes and increases median wall time by at most 20%. These are screening thresholds. If only progress scores improve, stop. If correct decisions repeatedly fail in contact, test grasp geometry next. If additional views appear to explain a gain, compare against the same views in chronological order before scaling.

## Full evaluation and verification

Freeze both configurations and their hashes before a fresh Default run of all 120 tasks × 10 episodes per condition. Use the same command without the `--task` filters, with `--task-set benchmark --num-runs 10` and new output paths. Keep the 12 development tasks in the official result. Separately report the other 108 tasks from 41 scene files. They test transfer within a public suite, and related layouts may recur.

Estimate the mean within-task change in success rate on those 108 tasks. Resample whole scenes with both conditions together for a 95% bootstrap interval. If the interval spans zero, treat the gain as inconclusive. Before claiming a lead, confirm a promising result at 25 episodes per task, report every run, and compare with the current Default leader. Evaluate Vague and Specific separately with the frozen policy.

For [submission](https://huggingface.co/spaces/nvidia/robolab-leaderboard), document Yugo’s original contribution, training, model, configuration, hardware and revisions. Use one policy throughout. Exclude task-specific prompts, skills, routing, scripted actions and recovery rules. Preserve all episodes, logs, metrics and videos. Check that the [merge and census](../../src/amp/eval/robolab_merge.py) pass and NVIDIA’s `analysis/read_results.py` reads the downloadable results at the declared commit. Arrange a live endpoint or checkpoint and client/server code for organizer verification.

## Reproduce the public log analysis

Download the [pinned silos-0 episode log](https://huggingface.co/datasets/TabTabTab/robolab-silos-0/resolve/6b5efaadc70068cd1fdc9b7e9c3b744490cdf0d8/unpacked/robolab/episode_results.jsonl) as `episode_results.jsonl`. This offline analysis uses evaluator fields that must stay outside the policy. Count an unmet grasp only when the reason lists an unsatisfied condition. Four other rows mention a grasp as the best progress made.

```python
import json
from collections import Counter

with open("episode_results.jsonl", encoding="utf-8") as source:
    rows = [json.loads(line) for line in source]

assert len(rows) == 1200 and all(r["instruction_type"] == "default" for r in rows)
tasks = {r["task_name"] for r in rows}
assert len(tasks) == 120
assert {(r["task_name"], r["episode"]) for r in rows} == {
    (task, i) for task in tasks for i in range(10)
}
misses = [r for r in rows if not r["success"]]
prefix = ("Condition not satisfied:", "Conditions not satisfied:")
grasp = [r for r in misses if r["reason"].startswith(prefix)
         and "object_grabbed(" in r["reason"]]
print(len(rows) - len(misses), len(misses))                 # 1070 130
print(len(grasp), len({r["task_name"] for r in grasp}))     # 92 30
print([sum(r["score"] == 1 for r in group)
       for group in (misses, grasp)])                       # [26, 9]
print(Counter(tag for r in misses for tag in r["attributes"]
              if tag in {"simple", "moderate", "complex"})) # 54, 38, 38
```
