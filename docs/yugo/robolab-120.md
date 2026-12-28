[Yugo Robotics](https://yugorobotics.com) &nbsp; / &nbsp; Research note 01 &nbsp; / &nbsp; 28 December 2026

# When should a robot call the model?

Tonight we went back to a single missed grasp in [Rok Benko’s CaaP](https://github.com/rokbenko/caap).

In [placement 142](https://github.com/rokbenko/caap/blob/caap-0.1/results/simulation/supervisor/takeovers.md#placement-142-rescued), two programs tried to put the same cube into a bowl. Both closed the gripper on empty air.

The handwritten program looked again and tried another grasp. It finished in **21 seconds**. The generated program handed the problem to a model. It finished in **148 seconds**, including 124 seconds waiting for the model.

Both counted as successes. One took 127 seconds longer in simulation.

## What 49 out of 50 hides

CaaP, short for *Code as a Policy*, is our starting point. Our co-founder Rok built it to let a model write a Python skill, test it in simulation and leave the robot with a program it could run locally.

We compared the programs on 50 cube positions held out of the development runs. The generated program finished 41 on its own. A supervisor rescued eight of the remaining nine. **Both approaches solved exactly the same 49 placements and missed the same one.**

![The handwritten program took 750.4 seconds in total. The supervised program took 1,308.7 seconds, including 569.7 seconds of model wait.](research/2026-12-28/caap-time.svg)

The supervised program had the faster median successful run, 13.3 seconds against 14.1. Across all attempts it took **74% longer**. Nine handovers consumed 54% of its total time. These figures include simulated motion and model waits on one task. [View the matched records.](robolab-120-experiment.md)

On the [physical SO-101 arm](https://github.com/rokbenko/caap/blob/caap-0.1/results/arm/README.md), the opposite mistake appeared. The fingers picked up a soft paper ball twice, but the program judged the gripper empty and let go. The generated program finished three of six attempts, with adjustments during testing.

An empty grasp and a compressed part can look similar to a gripper sensor. A reusable skill has to tell them apart.

## Where GPT-6.3 Astra fits

We use [GPT-6.3 Astra](https://openai.com/index/introducing-gpt-6-3-astra/) in skill development and evaluation. We want to use its understanding of motion to compare the camera replay with gripper readings. Did the part move with the fingers? When did it slip? Can Astra revise the Python skill and show us which earlier jobs the change might break?

A [December 24 study by Proception AI](https://arxiv.org/pdf/2612.41434#page=9) gives us a reason to take preparation seriously. Before seeing any tasks, GPT-6.3 Astra could study the robot and write control tools. On a two-handed simulated robot, the researchers reported **91 of 120 tasks solved without that preparation and 113 with it** under their corrected scoring. Increasing Astra’s reasoning effort from medium to high moved the prepared system from 113 to 114.

Their [single-arm Franka run](https://arxiv.org/pdf/2612.41434#page=11) solved 67 of 120. The robots had different reach, grippers and control code. The study ran one episode per task. For a factory that already owns its arm, the question is how much better preparation can buy when the hardware stays fixed.

## The benchmark and the business

Our ambition is to lead [NVIDIA’s RoboLab-120 leaderboard](https://research.nvidia.com/labs/srl/projects/robolab/leaderboard.html?family=all) in **full task success with Default instructions**. Tonight, silos-0 led across all policies with 1,070 successes in 1,200 episodes, or 89.2%. Yugo has no published RoboLab score.

We matched [all 1,200 public results to NVIDIA’s scene files](robolab-120-experiment.md#one-workstation-several-jobs). At one simulated packing station, the leader packed three cans in 10 of 10 runs. Asked to pack three boxes instead, it finished 7 of 10. The arm, scene file and time allowance were the same.

How long would it take that plant to approve the box program? Could it switch back to cans on Monday?

We plan to simulate the whole job, from the first instruction through contact, recovery and release. In development we can vary starting positions, camera views and grip, then replay failures against a proposed fix. For the official benchmark we intend to keep the standard setup and let the model choose every action. In a plant, an engineer would approve a versioned program for local execution.

We want each skill to carry a record of **what failed, what fixed it and under which conditions the fix still works**. We would time two ways of commissioning the box job, adapting the can program and starting from scratch. Both have to pass the same checks, including a return to cans.

If starting from scratch is just as quick, our case for reuse gets weaker. The commercial result we want is a second job that takes fewer engineering hours to approve, preserves the first job and needs no extra operator help.

---

[Evidence and calculations](robolab-120-experiment.md) · [CaaP 0.1](https://github.com/rokbenko/caap/tree/caap-0.1) · [Yugo Labs](../../README.md)
