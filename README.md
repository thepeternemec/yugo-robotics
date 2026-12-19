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
  <a href="https://yugorobotics.com/#platform"><strong>Try the simulation</strong></a> ·
  <a href="https://yugorobotics.com/technology">Technology</a> ·
  <a href="https://yugorobotics.com/benchmarks">Benchmarks</a> ·
  <a href="#repository-guide">Repository guide</a> ·
  <a href="https://yugorobotics.com/about">About us</a>
</p>

**Yugo turns work instructions into Python skills for industrial robots.** We use GPT-6.3 Astra during training to develop and evaluate those skills. Your team tests the program on your equipment, approves it and runs it **entirely on premises**.

Yugo works with robotic arms from different brands through their controller interfaces. You can keep your existing robots and adapt a tested skill when a part, fixture or production order changes.

## See a skill in action

> Load the housing, fit the insert and advance the line only if the insert sits flush.

<p align="center">
  <a href="https://yugorobotics.com/#platform"><img src="website/assets/flexible-cell.webp" alt="Open the Yugo simulation of two robotic arms assembling and checking a part" width="720"></a>
</p>

[Try a bad fit in the simulation →](https://yugorobotics.com/#platform) One arm loads the housing while the other picks up the insert. Once the first arm clears the fixture, the second fits the insert. If the gauge detects a raised edge, the cell holds the assembly for review.

<details>
<summary><strong>See the illustrative Python policy</strong></summary>

A policy is the program that coordinates a task. This example shows the sequence in the simulation. Each installation needs its own controller connections, tooling and checks.

```python
with cell.parallel():
    left.load(housing)
    right.pick(insert)

left.retract()
right.fit(insert)
right.retract()

if gauge.seated():
    line.advance()
else:
    cell.hold()
```

</details>

The [browser simulation](https://yugorobotics.com/#platform) illustrates the workflow. Hardware demos are coming soon.

## Technology

### How a model improvement reaches the factory

We use [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra) to help write and evaluate robot programs. When a new model becomes available, we can revisit a specific failure, such as a missed pick after a tray shifts. **A model release never changes the program running on your line automatically.**

| Stage | What happens |
| --- | --- |
| Define the task | An operator describes the job, the available tools and what a good part looks like. |
| Develop the skill | Engineers use the model to draft or revise Python code that calls the skills available on the cell. |
| Test and approve | The team compares the candidate with the current program, tests part variations and recovery, then approves a version for the cell. |
| Run locally | The approved program reads sensors, commands the robot through its controller, checks the result and logs each cycle. |

**On the factory network**, production policy generation, review and execution stay on site. Images, instructions, robot state and logs stay inside the plant. The motion loop makes no live calls to Astra or the cloud.

### Why use code for repeatable work?

For a repeatable job, Yugo can run an approved program in place of asking a vision-language-action (VLA) model to predict each move. An engineer can inspect the exact condition that stops the line and test a change before releasing it.

![Yugo’s Python program achieved 4.3 times the motion speed of a VLA baseline on one simulated task.](docs/yugo/images/motion.svg)

**Yugo motion comparison.** On [one simulated task](https://yugorobotics.com/technology#benchmark), Yugo reported **4.3× faster motion** than the VLA baseline. The comparison covers motion time only. Hardware speed, full cycle time and accepted parts per hour still need validation on the physical cell.

### What the training model scored

![On AA-Robotics v0.1, GPT-6.3 Astra scored 96 out of 100 and GPT-6.2 Astra scored 79.](docs/yugo/images/astra.svg)

**Independent model evaluation.** [Artificial Analysis](https://x.com/ArtificialAnlys/status/2131542968603668871) reported **96/100** for GPT-6.3 Astra on [AA-Robotics v0.1](https://www.withplayground.ai/leaderboard/benchmarks/aa-robotics). That score describes the model. We assess each Yugo installation separately against the customer’s parts and process.

### Research foundation

Yugo is commercializing the code-based approach demonstrated in Apple’s [On Agentic Manipulation Policies (AMP1)](https://apple-aiml-research.github.io/ml-amp/). Yugo adds the controller integrations, task tests, approval process and local execution needed to deploy a skill on a particular cell.

<details>
<summary><strong>Explore the five research benchmarks and proposed Yugo hardware tests</strong></summary>

The scores below come from [Apple’s research](https://apple-aiml-research.github.io/ml-amp/#benchmarks). The final column describes the physical tests we plan to run.

| Benchmark | Research result | Proposed Yugo test |
| --- | ---: | --- |
| RoboLab-120 | 85.6% | Rephrase a sorting instruction and check that the arm leaves flagged parts behind. |
| LIBERO-PRO | 95.2% | Move a tray and measure first-attempt placement success. |
| robosuite | 100% | Check whether two arms can seat a seal within tolerance. |
| BEHAVIOR-1K | 96% | Shift a sample rack and measure placement error. |
| RoboDojo | 84.1% | Present a tilted insert and time recovery after practice. |

RoboLab-120 uses the paper’s default instruction setting. RoboDojo reports AMP1+ after practice. [Compare the methods and conditions →](https://yugorobotics.com/benchmarks)

</details>

## Deployment

Start with a job that changes often. For a new tray layout, the team might keep the gripper commands, update the pick positions and rerun the placement tests. A second station can reuse that work after engineers check its controller, tooling, calibration and clearances.

| Application | What to verify on site |
| --- | --- |
| Assembly and inspection | Fit quality, cycle time and how the cell handles a failed check |
| Kitting and sorting | Part selection, kit completeness and missing parts |
| Pick and place | Position tolerance and recovery when the destination is occupied |
| Machine tending | Fixture seating, machine signals and recovery after an interruption |

For lights-out operation, the cell also needs reliable part supply, sensing, lighting and a way to call for assistance. The robot controller, interlocks and emergency stops remain part of the equipment’s control system. See the [industrial validation plan](docs/yugo/industrial-validation.md).

### Business model

Yugo combines **task training** with a **software subscription** based on agreed working hours per robot. Customers can start with one task on existing equipment and expand to compatible robots as they validate additional jobs. We scope each deployment around the equipment, tooling and work involved.

[Plan a deployment](https://yugorobotics.com/#pilot) · [Contact Yugo](mailto:contact@yugorobotics.com) · [Read the journal](https://yugorobotics.com/blog)

## Repository guide

This repository includes the public website, interactive workcell and preserved research implementation. The production robot runtime and site-specific controller integrations are supplied as part of a deployment.

| Path | Start here for |
| --- | --- |
| [`src/amp/`](src/amp/) · [Upstream README](README-AMP1.md) | Research code for perception, planning, motion and evaluation |
| [`docs/yugo/`](docs/yugo/) | [Technical roadmap](docs/yugo/research-roadmap.md), [deployment tests](docs/yugo/industrial-validation.md) and [go-to-market notes](docs/yugo/go-to-market.md) |
| [`website/`](website/) · [`website-source/partials/`](website-source/partials/) | Public pages, shared navigation, simulation and browser pitch |
| [`tests/`](tests/) | Browser checks for the website and pitch |

### Run the website locally

From the repository root, serve the static files and open [localhost:4173](http://localhost:4173/).

```bash
python3 -m http.server 4173 --directory website
```

### Run the research code

Start with the [research quickstart](docs/quickstart.md) for Linux, Python 3.11, NVIDIA GPU and simulator requirements. The research setup uses [configurable model endpoints](docs/models.md), which can include external providers. Review those settings before running [evaluations](docs/reproducing-the-paper.md).

## License and credits

See the [license](LICENSE), [acknowledgements](ACKNOWLEDGEMENTS) and [research citation](CITATION.cff). The simulation uses [I2RT YAM geometry under the MIT license](website/assets/yam-license.txt). Website fonts and Three.js retain their included notices.

Yugo Robotics is independent of Apple. Apple does not operate or endorse Yugo.

[Report an issue](https://github.com/thepeternemec/yugo-robotics/issues)
