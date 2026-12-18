<p align="center">
  <img src="website/assets/favicon-mono.svg" alt="Yugo Robotics" width="72" height="72">
</p>

<h1 align="center">Yugo Robotics</h1>

<p align="center"><strong>Flexible robotic cells for lights-out production.</strong></p>

<p align="center">
  <a href="https://yugorobotics.com"><img src="https://img.shields.io/badge/Website-yugorobotics.com-132fff?style=flat-square" alt="Website"></a>
  <a href="https://yugorobotics.com/technology"><img src="https://img.shields.io/badge/Technology-Robot%20cells-171717?style=flat-square" alt="Technology"></a>
  <a href="https://yugorobotics.com/benchmarks"><img src="https://img.shields.io/badge/Benchmarks-AMP1%20foundation-171717?style=flat-square" alt="Benchmarks"></a>
  <a href="https://yugorobotics.com/#pilot"><img src="https://img.shields.io/badge/Status-Hardware%20demos%20coming%20soon-132fff?style=flat-square" alt="Hardware demos coming soon"></a>
  <a href="docs/yugo/industrial-validation.md"><img src="https://img.shields.io/badge/Deployment-On%20premises-171717?style=flat-square" alt="On premises"></a>
  <a href="pyproject.toml"><img src="https://img.shields.io/badge/Python-3.11-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.11"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-See%20LICENSE-525252?style=flat-square" alt="License"></a>
</p>

<p align="center">
  <img src="website/assets/flexible-cell.webp" alt="Two I2RT YAM arms in the Yugo flexible robotic cell simulation" width="760">
</p>
<p align="center"><sub>Reference cell simulation · hardware demos coming soon · <a href="https://yugorobotics.com">yugorobotics.com</a></sub></p>

**Yugo Robotics works with robotic arms from different brands, so clients can use the robots they already own.** Yugo connects robotic arms, tooling and sensors through local Python programs to coordinate loading, assembly and inspection. **Execution stays entirely on premises.**

Hardware demos are coming soon. The workcell on [yugorobotics.com](https://yugorobotics.com) is an interactive simulation; the 4.3× motion-time result is a separate measurement from one simulated task.

[Website](https://yugorobotics.com) · [Technology](https://yugorobotics.com/technology) · [Benchmarks](https://yugorobotics.com/benchmarks) · [Blog](https://yugorobotics.com/blog) · [Contact](mailto:contact@yugorobotics.com)

## Contents

- [What we are building](#what-we-are-building)
- [Inside a Yugo cell](#inside-a-yugo-cell)
- [Software](#software)
- [Applications](#applications)
- [Deployment path](#deployment-path)
- [Status and evidence](#status-and-evidence)
- [Technology](#technology)
- [Research foundation](#research-foundation)
- [Repository guide](#repository-guide)
- [Research quickstart](#research-quickstart)
- [Contact](#contact)
- [License and notices](#license-and-notices)

## What we are building

Yugo integrates with existing robotic arms through controller interfaces configured for each robot model and its tooling. Clients can connect arms from different brands or deploy a complete cell with local software. Our simulation illustrates a two-arm workflow: one arm loads a housing while the other prepares an insert. The arms hand off shared work, and the line advances only after an in-line gauge verifies that the insert sits flush. If the check fails, the cell holds the assembly for review.

The first cell establishes the process. The next cell can reuse the software, tooling specifications and quality checks, with each installation verified on site.

Lights-out operation needs its own sensing and lighting, a reliable parts supply and a way to call for help. **Hardware demos are coming soon.** Each installation is configured and tested with the client’s robots, tooling and task.

## Inside a Yugo cell

- **Robotic arms from different brands.** Use existing robots through configured controller interfaces, with independent tasks executed in parallel and shared work coordinated through the cell program.
- **Tooling, fixtures and gauges.** Grippers, fixtures and in-line checks sized to the part and the assembly.
- **Sensing and lighting.** Cameras, RGB-D observations, robot telemetry and machine signals for the cell's own perception.
- **Local compute.** The policy runtime and cell software run on the factory network.
- **Skill API.** A bounded interface exposing the operations the cell can perform, such as picking, placing and fitting.
- **Operator review.** Engineers inspect the policy; an operator approves it for the defined task and cell before motion.
- **Line control.** The line advances only after the fit check passes; a failed check holds the part for review and recovery.
- **Part supply and assistance.** A reliable parts supply and a defined way to call for help are part of the cell's operating plan.

The reference cell uses I2RT YAM v1 arm and gripper geometry. The model adaptation and its MIT licence are in [`website/assets/yam-license.txt`](website/assets/yam-license.txt).

## Software

A **policy** is the Python program that coordinates a task. It finds parts, calls the cell's available skills, checks machine signals and verifies the result. Engineers inspect the sequence; an operator releases it. The example below is from the cell simulation:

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

The example shows task logic, not a fixed robot API. Engineers configure the underlying robot commands, camera calibration, tooling, fixtures and checks for each installation. Cell interlocks, emergency stops and the robot controller remain part of the equipment's control system.

**Approved programs execute entirely on premises.** GPT-6.3 Astra is used during training and policy development. Production runs the approved Python program locally, with no cloud processing or cloud calls in the motion loop.

## Applications

| Workflow | What the cell does | What we plan to measure |
| --- | --- | --- |
| Assembly | Load a housing, fit an insert and verify the seating | Fit and seat quality, cycle time, failed-fit handling |
| Kitting | Fill tray slots with the correct parts and verify the kit | Part selection, placement tolerance, kit completeness |
| Pick and place | Move parts between defined stations | Grasp success, position variation, occupied destinations |
| Machine tending | Load blanks into machine fixtures using cell signals | Seating quality, machine signals, recovery |
| Inspection | Run an in-line gauge or fit check and hold failures | Accepted parts per hour, stoppages, interventions |
| Line control | Advance the line only when the required checks pass | Handoffs, stoppages, operator intervention |

These are target workflows for the first cells, not completed customer deployments. Hardware demos are coming soon.

## Deployment path

1. **Plan the cell.** Describe the workspace, task, parts, needed output and cycle-time and quality targets. Contact us to discuss the deployment.
2. **Configure the cell.** Connect the client’s existing robotic arms through their controller interfaces. Configure grippers, fixtures, gauges, sensors, local compute and allowed skills for the task.
3. **Validate.** Test nominal behavior, part variations, clearances, bad fits and recovery in simulation and on site. An operator approves the task program before motion.
4. **Replicate.** Reuse the software, tooling specifications and quality checks, then calibrate and verify each new station and handoff.

**Can I use my existing robots?** Yes. Yugo works with robotic arms from different brands through integration with their controllers and tooling. Share your robot models and task so we can scope the connection. We can also help you deploy a complete cell.

**Do operators need to code?** No. Operators describe the task and review the program. The engineering team configures the robot interfaces, skills and cell constraints.

[Plan a deployment](https://yugorobotics.com/#pilot) or email [contact@yugorobotics.com](mailto:contact@yugorobotics.com).

## Status and evidence

| Area | Current status |
| --- | --- |
| Simulation | Interactive cell on yugorobotics.com; illustrates the workflow |
| Hardware | Demos coming soon; hardware speed and accuracy still need testing |
| Motion benchmark | 4.3× faster motion vs. VLA on one simulated task |
| Training model | GPT-6.3 Astra; external 96/100 result on AA-Robotics v0.1 |
| Deployment | Policy generation, processing, review and execution on premises |

**Motion-time result.** The founder-reported 4.3× result compares motion time with a VLA baseline on one simulated task. It is not attributed to Apple. It measures motion alone, not cell throughput, and has not been validated on hardware. Hardware speed and accuracy still need testing.

**Training model.** We use GPT-6.3 Astra in the robot-training workflow to develop and evaluate Python policies. Distinct from factory execution, the model is not in the motion loop. Artificial Analysis reported 96/100 on AA-Robotics v0.1 for GPT-6.3 Astra on December 11, 2026, 17 points above GPT-6.2 Astra. That is an external model evaluation, not a Yugo cell result. See the [Artificial Analysis announcement](https://x.com/ArtificialAnlys/status/2131542968603668871) and [AA-Robotics leaderboard](https://www.withplayground.ai/leaderboard/benchmarks/aa-robotics).

**On-premises boundary.** Images, instructions, robot state and policies stay on the factory network. Generation, processing, review and execution operate without cloud processing. Cell safety—interlocks, emergency stops and the robot controller—remains part of the equipment control system.

## Technology

Yugo coordinates robotic arms from different brands with a local Python program. Clients can retain their existing robots and tooling, with each controller interface configured for the installation. Independent tasks run in parallel, shared work waits for clearance, and the line advances only after a check passes.

1. **Input** — task instruction and cell state: instructions, RGB-D observations, robot telemetry and machine signals.
2. **Policy** — a Python program that turns scene perception into planning and motion commands against the cell's allowed skills.
3. **Check** — review and preview: operator approval, operating limits, collisions and tooling checks before release.
4. **Execute** — the local controller executes timed waypoints and gripper or tool commands, then observes, verifies, logs and repeats.

The Python policy calls configured skills; skills call the robot controller; sensors and checks verify the result. GPT-6.3 Astra can assist training and policy development, but approved production programs run locally without live model calls.

Read more at [yugorobotics.com/technology](https://yugorobotics.com/technology).

## Research foundation

Yugo commercializes the code-based approach demonstrated by Apple's **On Agentic Manipulation Policies (AMP1)** research. AMP1 shows a model writing and executing Python to access sensing, perception and motion tools, inspecting outcomes and choosing what to observe next. Yugo combines that approach with equipment integration, local generation, operator review, execution records and a complete cell.

The upstream implementation is preserved in this repository. See the [Apple AMP1 research](https://apple-aiml-research.github.io/ml-amp/), the [preserved upstream README](README-AMP1.md), and [`CITATION.cff`](CITATION.cff). **Yugo Robotics is independent of Apple, with no affiliation or endorsement.** The 4.3× result is Yugo's founder-reported motion-time result, not an Apple result.

### AMP1 benchmark foundation

Five benchmarks from Apple's AMP1 and AMP1+ research guide the proposed hardware tests for Yugo skills. The scores below are from Apple's research, not Yugo cell results. Each is paired with a proposed hardware test on [yugorobotics.com/benchmarks](https://yugorobotics.com/benchmarks).

| Benchmark | Apple AMP1 / AMP1+ | Proposed Yugo hardware test |
| --- | --- | --- |
| RoboLab-120 | 85.6% | Planned |
| LIBERO-PRO | 95.2% | Planned |
| robosuite | 100% | Planned |
| BEHAVIOR-1K | 96% | Planned |
| RoboDojo | 84.1% | Planned |

The benchmarks and simulators are not part of this repository; install them under their own licences as described in the [upstream quickstart](docs/quickstart.md) and [`ACKNOWLEDGEMENTS`](ACKNOWLEDGEMENTS).

## Repository guide

| Area | Contents |
| --- | --- |
| [`src/amp/`](src/amp/) | Preserved AMP1 research implementation: policy generation, perception, motion and evaluation code |
| [`docs/`](docs/) | Upstream quickstart, model configuration, evaluation and simulator guides |
| [`docs/yugo/`](docs/yugo/) | Industrial validation plan, go-to-market notes and technical roadmap |
| [`website/`](website/) | Public site for yugorobotics.com, benchmarks, blog, interactive cell and browser pitch |
| [`website-source/partials/`](website-source/partials/) | Shared header, footer and deployment-dialog partials for the site |
| [`tests/`](tests/) | Browser regression checks for the public site and pitch |
| [`README-AMP1.md`](README-AMP1.md) | Preserved upstream research README, setup and evaluation commands |
| [`CITATION.cff`](CITATION.cff) | Citation for the upstream AMP1 paper |
| [`ACKNOWLEDGEMENTS`](ACKNOWLEDGEMENTS) | Third-party notices for the AMP1 research implementation |
| [`website/assets/yam-license.txt`](website/assets/yam-license.txt) | I2RT YAM model licence and adaptation notice |

This repository contains both the public Yugo website and the preserved AMP1 research implementation. The research code is not the production cell controller; the website's interactive cell is a visualization, not a validated robot simulation or live telemetry. The production robot runtime and cell controls remain part of a deployment.

## Research quickstart

The AMP1 research implementation requires Linux, NVIDIA GPUs and configured model endpoints. Choose model configuration and data flows that fit your deployment. See:

- [Quickstart](docs/quickstart.md)
- [Model configuration](docs/models.md)
- [Evaluation commands](docs/reproducing-the-paper.md)
- [Cell acceptance and on-premises verification](docs/yugo/industrial-validation.md)
- [Technical roadmap](docs/yugo/research-roadmap.md)

For the public site, serve the static website directory:

```bash
python3 -m http.server 4173 --directory website
```

Then open `http://localhost:4173/`. The public site is normally served at [yugorobotics.com](https://yugorobotics.com).

## Contact

Tell us which operation limits your output and how many parts you need per shift. Hardware demos are coming soon.

- Email: [contact@yugorobotics.com](mailto:contact@yugorobotics.com)
- [Plan a deployment](https://yugorobotics.com/#pilot)
- [Request a demo](mailto:contact@yugorobotics.com?subject=Yugo%20arm%20demo%20request)
- [GitHub issues](https://github.com/thepeternemec/yugo-robotics/issues)

## License and notices

The original upstream [licence](LICENSE) and [acknowledgements](ACKNOWLEDGEMENTS) remain in this repository and govern the included AMP1 research code and its dependencies. The I2RT YAM model assets are covered by their own MIT licence in [`website/assets/yam-license.txt`](website/assets/yam-license.txt). Website fonts and Three.js retain their included licence notices.

Yugo Robotics is an independent company. Apple does not endorse or operate Yugo.
