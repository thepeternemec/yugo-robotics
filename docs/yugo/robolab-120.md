# Yugo’s path to first on RoboLab-120

[Research roadmap](research-roadmap.md) · [First experiment](robolab-120-experiment.md) · [NVIDIA leaderboard](https://research.nvidia.com/labs/srl/projects/robolab/leaderboard.html?family=all)

**Research proposal · 28 December 2026 · No published Yugo score**

Our goal is the highest **full task success rate** on RoboLab-120 across all policies with Default instructions, with a result NVIDIA can verify. Our first question is whether a robot can keep track of what remains true as it changes the scene.

Imagine packing two parts into a tray. The robot sees the first part land in its slot. As it places the second, its wrist nudges the first out. A history of successful moves says the job is done. A fresh view of both slots says there is still work to do.

**Give the model a way to compare what it expected with what the cameras saw.** A useful check should catch both an empty grasp and a placement that a later move disturbed. A factory could reuse that check when the parts, tray or arm change.

## What it would take to lead

On 28 December, [NVIDIA’s All view](https://research.nvidia.com/labs/srl/projects/robolab/leaderboard.html?family=all) showed the following Default results. SR counts complete episodes. Score also rewards [partial progress](https://github.com/NVlabs/RoboLab/blob/9db0aaf09d9fe5d4f37b168320788258c7012463/docs/analysis.md).

| Policy | Full successes | SR | Score |
| --- | ---: | ---: | ---: |
| silos-0 | 1,070 / 1,200 | 89.2% | 94.4 |
| Apple AMP1 | 2,579 / 3,000 | 86.0% | 93.5 |

**We propose aiming for 92%**, or 1,104 successes in 1,200 episodes. That allows 96 misses, 34 fewer than the leader recorded. The [silos-0 authors](https://github.com/tabtabtabai/silos-0/tree/main/robolab) disclose a gripper modification. Yugo should keep the stock configuration and measure improvements against its own matched AMP1 run. Refresh the target against the live leader before submission.

The harder question is how much Yugo must improve from its own starting point. **If our baseline were 86%**, we would need to turn 72 of 168 failures into successes while preserving every existing win. That is about 43% of all misses. Use the first run to estimate how many failures better tracking could plausibly fix. If most failures occur after the model has already chosen the right part and recognized the problem, put the next effort into grasp geometry.

### Where to look first

We counted all 130 failures in the [public silos-0 log](https://huggingface.co/datasets/TabTabTab/robolab-silos-0/blob/6b5efaadc70068cd1fdc9b7e9c3b744490cdf0d8/unpacked/robolab/episode_results.jsonl).

| Observation | What to investigate in Yugo’s own runs |
| --- | --- |
| 92 failures across 30 tasks list an unmet grasp condition. | Did the model select the intended object? Did that object move with the fingers? Was there time to try? |
| 26 failures recorded a raw subtask score of 1.0. Nine also appear in the first group. | Did all requested conditions hold together when the episode ended? Compare the last observation with the video. |
| 54 misses were on simple tasks, 38 on moderate and 38 on complex. | Test basic handling and multi-step completion together. A change that helps long tasks can still cost more wins elsewhere. |

These labels guide video review. They cannot establish why a run failed. Even if all 26 full-credit failures turned into successes, the total would reach only 1,096. **Investigate how the robot acquires the part as well as where it leaves it.** [Reproduce the counts](robolab-120-experiment.md#reproduce-the-public-log-analysis).

## What Yugo would add

[Rok Benko’s CaaP](https://github.com/rokbenko/caap/tree/caap-0.1) showed the value of making a skill testable. On one simulated cube-to-bowl task, a generated program completed 41 of 50 held-out placements. A supervisor recovered eight of nine misses, matching a separate baseline at 49 of 50. [Eight handovers began with the gripper closing on nothing.](https://github.com/rokbenko/roboglot/blob/a14f0354832d491436ad83ee707bd18a3cdfd34b/docs/guides/caap/results.md) Can the acting model detect that mistake from its own observations?

[Apple’s AMP1](https://apple-aiml-research.github.io/ml-amp/) already lets one model write Python, inspect images and check a move. Yugo’s proposed change is to **link each expected effect to the observations that support or contradict it**, throughout one episode.

| Moment | What the model can inspect |
| --- | --- |
| Before contact | The intended part and destination, their image regions, and what should change during the lift. |
| After lifting | Aligned views of the part and fingers, measured gripper opening and any disagreement between views. |
| After release and later moves | The latest view of each destination beside its earlier evidence. A previously filled slot may now be empty or hidden. |

The model identifies the parts and writes its expectations. A read-only tool retrieves the relevant before-and-after views and measurements. The same model decides whether to seek a better view, act, recover or finish. Clear the record between episodes.

This design aims for NVIDIA’s **LM track**. Adding a separate decision-maker or a planner that computes motions would move the design toward **Systems**. The organizers determine the track. Follow the [submission rules](https://huggingface.co/spaces/nvidia/robolab-leaderboard/blob/main/instructions.md) from the first experiment.

## Decisions in order

1. **Find the failure.** Run the existing harness on 12 tasks. Identify the first frame where reality diverged from the plan and whether the model noticed.
2. **Test the memory.** Keep the model and budgets fixed. Advance only if more jobs finish across multiple scenes at an acceptable cost. [Experiment and decision thresholds](robolab-120-experiment.md)
3. **Test transfer.** Freeze the design. Compare on the other 108 tasks and report the entire 120-task suite. Check Vague and Specific instructions separately. Seek verification for a result that beats the current leader.
4. **Bring the test back to the plant.** Turn a repeatable failure into a reviewable acceptance test for a local skill. Change the second part in the kit, verify that the first stays seated, and measure time to approval. The [factory protocol](industrial-validation.md) separately evaluates execution without live model calls.
