[Yugo Robotics](https://yugorobotics.com) &nbsp; / &nbsp; [Research note 01](robolab-120.md) &nbsp; / &nbsp; 28 December 2026

# Evidence behind the research note

This record separates Yugo’s analysis of existing runs from the simulations we plan to perform. The two tables linked below contain derived measurements. We ran no new robot trials for this note.

## Two programs, the same 50 placements

[Per-placement comparison · 50 rows](research/2026-12-28/caap-placements.csv)

On 2 December, [CaaP 0.1](https://github.com/rokbenko/caap/tree/caap-0.1) tested a 3 cm cube and a 12 cm bowl in MuJoCo. We matched the [handwritten baseline](https://github.com/rokbenko/caap/blob/caap-0.1/results/simulation/held-out/seed_policy.jsonl), [generated program](https://github.com/rokbenko/caap/blob/caap-0.1/results/simulation/held-out/nemotron-reasoning-off.jsonl) and [supervised runs](https://github.com/rokbenko/caap/blob/caap-0.1/results/simulation/supervisor/episodes.jsonl) by placement IDs 100–149 and checked the starting cube coordinates. The generated program used Nemotron 3.5 Super VL with reasoning off during authoring. Its supervisor used default reasoning. **GPT-6.3 Astra did not produce these results.**

| Measure | Handwritten program | Generated program with supervision |
| --- | ---: | ---: |
| Completed before a model took over | 49/50 | 41/50 |
| Final completions | 49/50 | 49/50 |
| Model calls during execution | 0 | 35 |
| Median successful episode | 14.10 s | 13.30 s |
| Motion across all attempts | 750.44 s | 739.02 s |
| Waiting for the model | 0 s | 569.715 s |
| Total time across all attempts | 750.44 s | 1,308.735 s |
| Total time divided by completed jobs | 15.32 s | 26.71 s |

CaaP [records the original attempt and takeover separately](https://github.com/rokbenko/caap/blob/caap-0.1/caap/sim_runner.py#L272-L280). The generated program used 602.12 seconds before handovers. Recovery added 136.90 seconds of motion and 569.715 seconds of model wait. That makes 706.615 seconds in recovery, or 54.0% of the supervised total. Dividing 1,308.735 by 750.44 gives 1.744. Both totals include the failure on placement 139. Neither includes authoring, review, resetting the scene or operator labor.

On [placement 142](https://github.com/rokbenko/caap/blob/caap-0.1/results/simulation/supervisor/takeovers.md#placement-142-rescued), the generated program used 6.26 seconds before handing over. Recovery added 17.48 seconds of motion and 124.465 seconds of model wait. The [handwritten policy](https://github.com/rokbenko/caap/blob/caap-0.1/policies/seed_policy.py#L51-L80) could look again after a missed grasp. The [generated policy](https://github.com/rokbenko/caap/blob/caap-0.1/results/simulation/nemotron-reasoning-off/20261202-120222-pick_place_bowl/policy_final.py#L49-L58) returned a failure. Motion settings also differed, so the comparison cannot isolate the effect of a retry.

The [physical SO-101 trials](https://github.com/rokbenko/caap/blob/caap-0.1/results/arm/README.md) used a paper ball at one taught location. A person judged three of six attempts successful with the generated program. The team changed the jaw threshold and firmed the ball during testing. The same code could run on hardware, but its reliability on a production line remains unknown.

## One workstation, several jobs

[Per-task comparison · 120 rows](research/2026-12-28/robolab-tasks.csv)

We joined the [silos-0 episode records](https://huggingface.co/datasets/TabTabTab/robolab-silos-0/blob/6b5efaadc70068cd1fdc9b7e9c3b744490cdf0d8/unpacked/robolab/episode_results.jsonl) to [NVIDIA’s task table at the reported revision](https://github.com/NVlabs/RoboLab/blob/ad45d4f974725d020f82c2b0d77d78533aeba2b3/robolab/tasks/_metadata/task_table.csv) by task name. Each task had 10 distinct Default episodes. We counted full successes from the final success flag.

Of 47 scene files, 31 supported multiple tasks, covering 104 of 120 tasks. In **23 of those 31 scenes**, at least one task finished 10/10 and another missed at least once. This counts observed outcomes. Sharing a scene file does not guarantee identical starting poses. The runs tested separate instructions and did not measure engineering effort or the transfer of a saved program.

| Items to pack | Cans | Boxes | Time limit for either job |
| --- | ---: | ---: | ---: |
| One | 10/10 | 10/10 | 60 s |
| Two | 10/10 | 10/10 | 180 s |
| Three | 10/10 | 7/10 | 240 s |

Each row pairs jobs using one scene file. The scene changes between rows. All three failed box runs earned two-thirds progress. Two listed an unmet grasp condition, and one listed a placement condition. Only a replay could establish why.

Across the suite, 92 of 130 misses listed an unmet grasp condition. We excluded four records mentioning a grasp only as the best progress achieved. Twenty-six misses had a raw progress score of 1.0, including nine in the grasp group. These counts overlap.

## Reading the other results

| Source | What the number means |
| --- | --- |
| [AA-Robotics v0.1](https://artificialanalysis.ai/articles/aa-robotics) | GPT-6.3 Astra’s [reported 96/100](https://www.withplayground.ai/leaderboard/benchmarks/aa-robotics) is a graded score on eight physical tasks with partial credit. It cannot predict factory yield. |
| [ProDigi, Tables 1, 3, 4 and 5](https://arxiv.org/pdf/2612.41434#page=8) | The prepared two-handed system scored 110/120 automatically. The authors counted three more successes after review. Their comparisons use the corrected result of 113/120. The study used one episode per task, a different simulator setup and robot-specific control code. |
| [NVIDIA RoboLab-120](https://research.nvidia.com/labs/srl/projects/robolab/leaderboard.html?family=all) | The leader silos-0 used GPT-6.1 Sol. Its [authors disclose modified gripper physics](https://github.com/tabtabtabai/silos-0/tree/main/robolab). [Apple AMP1](https://apple-aiml-research.github.io/ml-amp/) recorded 2,579/3,000 on the board and 85.6% in its separate 1,200-episode paper run. |

Yugo intends to use the standard simulator configuration. [NVIDIA’s rules](https://huggingface.co/spaces/nvidia/robolab-leaderboard/blob/main/instructions.md) require a learned model or planner to select the actions. A handwritten recovery trigger from the CaaP comparison would be ineligible. Yugo’s proposed [factory evaluation](industrial-validation.md) separately measures approval time, completed work and human intervention.
