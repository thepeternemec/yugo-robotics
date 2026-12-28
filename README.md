<p align="center">
  <a href="https://yugorobotics.com"><img src="docs/yugo/images/yugo-robotics.svg" width="100%" alt="Yugo Robotics — Frontier AI for the robots you already own."></a>
</p>

<p align="center">
  <a href="#technology"><img alt="Training with GPT-6.3 Astra" src="docs/yugo/images/training.svg"></a>
  <a href="docs/yugo/industrial-validation.md"><img alt="Execution on premises" src="docs/yugo/images/execution.svg"></a>
  <a href="#deployment"><img alt="Robotic arms from multiple brands" src="docs/yugo/images/arms.svg"></a>
  <a href="pyproject.toml"><img alt="Python 3.11" src="docs/yugo/images/python.svg"></a>
  <a href="LICENSE"><img alt="License and notices" src="docs/yugo/images/license.svg"></a>
</p>

<p align="center">
  <a href="https://yugorobotics.com/"><strong>Watch the simulation</strong></a> ·
  <a href="https://yugorobotics.com/technology">Technology</a> ·
  <a href="https://yugorobotics.com/benchmarks">Benchmarks</a> ·
  <a href="docs/yugo/robolab-120.md">RoboLab-120 roadmap</a> ·
  <a href="#repository-guide">Repository guide</a> ·
  <a href="https://github.com/rokbenko/caap">CaaP origin</a>
</p>

# Yugo Labs

**How much of a robot’s first job can we reuse when we teach it a second one?**

Yugo Robotics builds software for teams commissioning a new robotic arm or giving an existing arm multiple jobs. An engineer can adapt a Python skill across robot brands, review the change and run the approved program **entirely on premises**.

Yugo grew out of co-founder **[Rok Benko’s CaaP](https://github.com/rokbenko/caap)** (Code as a Policy). That project asked whether a language model could write a program once and then leave the motion loop. Interviews with factory teams gave us a second question. How quickly can a plant change that program while keeping a working process intact?

[Research origins](#research-origins) · [Customer interviews](#customer-interviews) · [System design](#technology) · [Worked example](#worked-example) · [Evaluation](#evaluation)

## Research origins

On **2 December 2026**, Rok presented [CaaP 0.1 in Berlin](https://github.com/rokbenko/caap/tree/caap-0.1). In one MuJoCo experiment, the same model, Nemotron 3.5 Super VL with default reasoning, played two different roles. It either chose actions throughout an episode or wrote a reusable Python policy ahead of time.

| CaaP 0.1 experiment | Successful trials | Median time per successful episode | Mean model calls per episode |
| --- | ---: | ---: | ---: |
| Model selects actions during execution | 6/10 | 75.4 s | 6.9 |
| Robot executes the saved program | 9/10 | 17.6 s | 0 |

The saved program took **10.7 minutes to author**. The live agent’s time includes model waits. The saved program’s time covers motion alone. With ten trials per method and different failure rates, the table cannot tell a factory how many runs it takes to recover the engineering effort. [Original run report](https://github.com/rokbenko/caap/blob/caap-0.1/results/simulation/nemotron-default-reasoning/20261202-115149-pick_place_bowl/REPORT.md) · [CaaP development in Roboglot](https://github.com/rokbenko/roboglot/tree/main/docs/guides/caap)

That upfront cost is the reason Yugo studies **skill reuse**. A program that runs quickly can still be expensive to change.

## Road to RoboLab-120

**Our research goal is first place on [NVIDIA’s RoboLab-120 leaderboard](https://research.nvidia.com/labs/srl/projects/robolab/leaderboard.html?family=all) for full task success with Default instructions.** Yugo has no published score yet.

If a robot places two parts in a tray and knocks the first one out while placing the second, both moves can look successful. The kit is still incomplete. We want to test whether a model that keeps track of each part and checks what changed can finish more jobs than the same model using ordinary tool history.

[Read the research direction](docs/yugo/robolab-120.md) · [Inspect the 12-task experiment](docs/yugo/robolab-120-experiment.md) · [See the factory validation plan](docs/yugo/industrial-validation.md)

## Customer interviews

When we asked factory teams where they would use Yugo, they drew a clear line. If an arm already did one job reliably, they would keep its program. They saw value when commissioning a new arm or asking an installed arm to switch between jobs.

Teams at large automotive manufacturers gave us a second constraint. They could not send production instructions to a cloud model. That requirement shaped the architecture. A plant must be able to revise, approve and execute a skill locally, including after a cold restart.

The interview findings informed the following design cases and proposed tests. **One pilot is in progress.**

| Decision on the factory floor | What we would change | What would count as progress |
| --- | --- | --- |
| Keep a proven single-task arm | Leave its production program in place. Use its behavior as a baseline if the job changes. | The original job still passes its acceptance tests after a changeover. |
| Give the same arm a second task | Reuse its controller connection, calibrated frames and compatible skills. Version the new path separately. | Less engineering time to the first approved run, including review and rework. |
| Commission a different robot brand | Carry over the task specification and tests. Bind the skill to the new controller and revalidate the motion. | Less commissioning effort than programming the same task from scratch. |
| Keep production inside the plant | Keep task authoring, review, execution and logs on the factory network. | Complete a task change and a restart with external network access blocked. |

## Technology

<p align="center">
  <img src="docs/yugo/images/policy-lifecycle.svg" width="100%" alt="Yugo's proposed local architecture. A task change produces candidate Python. Approval binds it to a robot profile. The runtime exchanges commands and feedback with the controller without calling a model.">
</p>

**A release binds one program revision to one robot configuration.** A waypoint expressed in the base frame of one arm may be unreachable on another. Reuse starts with the task constraints. The target arm’s coordinate frames, tool geometry, calibration and controller semantics determine the executable trajectory.

| Stage | Design contract |
| --- | --- |
| Author | Turn a requested change and a saved skill into a reviewable Python diff. Limit available operations to the cell’s declared capabilities. |
| Bind | Resolve frames, units, tool offsets and controller commands. Reject an unsupported operation before proposing a run. |
| Validate | Pin the code revision, adapter version, calibration and test cases. Replay normal operation, delayed feedback and interrupted runs. Require approval for the resulting configuration. |
| Execute | The approved program sequences local controller calls and evaluates feedback. The controller handles trajectory execution. A fault can pause the task and produce a local trace for review. |

We use **GPT-6.3 Astra** during skill development and evaluation. Customer instructions require a local authoring backend in the on-premises design. Updating a development model does not change a released program.

The local policy can still respond to feedback. A timing deviation can select a predefined pause branch without asking a language model to interpret the deviation. An engineer reviews the trace before changing the policy.

### Code lineage

The design originated in CaaP. The [GitHub fork](https://github.com/thepeternemec/yugo-robotics) preserves Apple’s [AMP1 research implementation](https://github.com/apple-aiml-research/ml-amp). In the [research agent loop](src/amp/agents/loop.py), a model can alternate between reasoning and tool execution during an episode. Yugo moves the revision of the policy outside repeated execution.

The public tree contains the research harness, validation plans and browser demonstration. **The production runtime and site-specific controller adapters are outside this repository.** The [research model configuration](docs/models.md) supports external providers, so a research run can have a different network boundary.

## Worked example

> Mirror the left arm’s movement on the right. Keep them in sync.

<p align="center">
  <a href="https://yugorobotics.com/"><img src="website/assets/arm-motion.webp" width="660" alt="Two arms following mirrored paths in Yugo’s interactive motion study"></a>
</p>

[Rotate the simulation](https://yugorobotics.com/) · [Simulate timing drift](https://yugorobotics.com/technology#runtime) · [Read the browser implementation](website/factory-3d.js)

The visualization drives both arms from a shared path parameter. Two physical controllers can follow geometrically correct paths and still arrive at corresponding points at different times.

For a plane through point $c$ with unit normal $n$, the reflection matrix is $H = I - 2nn^\top$. With both tool positions expressed in one calibrated frame and sampled on a common clock, define the synchronous error

```math
e(t) = \left\|p_R(t) - \left[c + H\left(p_L(t)-c\right)\right]\right\|_2.
```

This measures position at matched times. It mixes spatial error with timing skew. Compare timestamps at paired waypoints separately, and report clock uncertainty. The reflection has determinant $-1$, so applying it directly to a rotation matrix would produce an invalid tool orientation. A controller needs a valid orientation in $SO(3)$ and a feasible joint trajectory.

<details>
<summary><strong>Run a synthetic timing experiment with standard Python</strong></summary>

The right arm follows the same reflected line with a 40 ms delay. Both paths have identical endpoints after both arms finish. At 90 mm/s, the largest synchronous error is 3.6 mm.

```python
from math import dist, isclose

def left(t):
    return (-300 + 90 * min(1.0, max(0.0, t)), 0, 100)  # mm

def mirror(point):
    x, y, z = point
    return (-x, y, z)

def peak_error(delay):
    times = (i / 1000 for i in range(1101))
    return max(dist(mirror(left(t)), mirror(left(t - delay))) for t in times)

assert peak_error(0) == 0
assert isclose(peak_error(0.040), 3.6)
print(f"{peak_error(0.040):.1f} mm")
```

This calculation uses synthetic coordinates only. It issues no robot commands. On hardware, log timestamped poses and preserve failed and interrupted runs alongside successes.

</details>

## Evaluation

**Primary endpoint — elapsed time from a new instruction to the first approved run.** Compare Yugo with the plant’s current tools on matched changes. Hold the robot, acceptance criteria and operating limits fixed. Counterbalance which method the team uses first to reduce practice effects.

Agree on a time budget $B$ before testing. For each task $i$ and method $m$, record time to approval $T_{i,m}$, including authoring, testing, review and retries. Set $T_{i,m}=\infty$ if approval never occurs within the budget. Estimate the paired difference in time spent waiting for approval, capped at $B$.

```math
\widehat{\Delta}_B = \frac{1}{N}\sum_{i=1}^{N}
\left[\min(T_{i,\mathrm{baseline}}, B) - \min(T_{i,\mathrm{Yugo}}, B)\right]
```

A positive value favors Yugo. Two failures contribute zero to the difference, so report the approval rate by the deadline alongside the estimate. Track engineering hours separately. Estimate uncertainty by resampling paired tasks, keeping repeated cycles of the same program together.

### Evidence by source

| Evidence | What it measures | What remains open |
| --- | --- | --- |
| [CaaP 0.1](https://github.com/rokbenko/caap/blob/caap-0.1/README.md#results) | Successful episode duration with a live agent or a saved policy | Transfer across tasks and controllers |
| [Yugo simulation](https://yugorobotics.com/technology#benchmark) | Founder-reported **4.3× faster motion** than a VLA baseline on one simulated task | Independent reproduction, full cycle time and hardware throughput |
| [AA-Robotics v0.1](https://www.withplayground.ai/leaderboard/benchmarks/aa-robotics) | [Reported model score](https://x.com/ArtificialAnlys/status/2131542968603668871) of 96/100 for GPT-6.3 Astra | Performance of any particular deployed skill |

<details>
<summary><strong>Five research benchmarks and the corresponding Yugo experiments</strong></summary>

The percentages are task success rates from the [published research](https://apple-aiml-research.github.io/ml-amp/#benchmarks). The first four use AMP1 with Gemini 4 Argon. RoboLab-120 uses default instructions. RoboDojo reports AMP1+ after practice.

| Suite | Success | Proposed on-premises experiment |
| --- | ---: | --- |
| RoboLab-120 | [85.6% in the paper](https://apple-aiml-research.github.io/ml-amp/) (1,200 episodes) | Rephrase the same path change and measure first-draft agreement with the task specification. |
| LIBERO-PRO | 95.2% | Adapt a saved route and measure time to first approval. |
| robosuite | 100% | Mirror a motion and measure timing skew between controllers. |
| BEHAVIOR-1K | 96% | Transfer a skill to another workstation and record engineering hours. |
| RoboDojo | 84.1% | Test a revised policy against previously unseen timing faults. |

Apple’s [RoboLab leaderboard entry](https://research.nvidia.com/labs/srl/projects/robolab/leaderboard.html?family=all) reports 86.0% over 3,000 episodes. Both RoboLab figures belong to AMP1.

[Explore the five charts](https://yugorobotics.com/benchmarks) · [Read the experimental plan](docs/yugo/research-roadmap.md)

</details>

## Deployment

Our proposed commercial model covers initial task training and a software subscription based on working hours per robot. The first deployment should establish whether a second task takes less effort to commission while preserving the original job.

[Discuss a deployment](mailto:contact@yugorobotics.com) · [Industrial validation protocol](docs/yugo/industrial-validation.md) · [Customer discovery plan](docs/yugo/go-to-market.md)

## Repository guide

| Path | What to inspect |
| --- | --- |
| [Research README](README-AMP1.md) · [Quickstart](docs/quickstart.md) | Linux, Python 3.11, GPU and simulator requirements |
| [Agent loop](src/amp/agents/loop.py) · [Trace reader](src/amp/trace/reader.py) | Model time, tool time and episode events. Tool time includes more than physical motion. |
| [Robot contracts](src/amp/contracts/robot.py) · [Harness reference](src/amp/harnesses/amp1_basic/reference.md) | Backend interfaces and the operations exposed to the research agent |
| [Reproduction guide](docs/reproducing-the-paper.md) · [Pinned dependencies](docs/reproducibility.md) | Benchmark setup and evaluation procedure |
| [Website](website/) · [Shared page components](website-source/partials/) · [Tests](tests/) | Public product pages, motion study and browser checks |

To view the motion study locally, run this from the repository root and open [localhost:4173](http://localhost:4173/).

```bash
python3 -m http.server 4173 --directory website
```

## License and credits

Yugo Robotics was co-founded by **Peter Nemec** and **Rok Benko**. [About the founders](https://yugorobotics.com/about) · [Report an issue](https://github.com/thepeternemec/yugo-robotics/issues)

See the [license](LICENSE), [acknowledgements](ACKNOWLEDGEMENTS) and [research citation](CITATION.cff). The simulation uses [I2RT YAM geometry under the MIT license](website/assets/yam-license.txt). Website fonts and Three.js retain their included notices.

Yugo Robotics is independent of Apple. Apple does not operate or endorse Yugo.
