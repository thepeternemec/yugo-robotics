# Yugo Robotics

**Deploy intelligent software on your existing robots. Entirely on premises.**

Yugo Robotics brings task-driven intelligence to the equipment already on your
factory floor. Connect your robot, gripper, sensors, and fixtures. Describe the
task, review the policy, and run approved behavior inside your factory network.

Production images, instructions, robot state, and policy processing stay on
premises. Approved policies execute locally without live model calls in the
motion loop.

[Website](https://yugo-robotics.vercel.app/) ·
[Technology](https://yugo-robotics.vercel.app/technology) ·
[Plan deployment](https://yugo-robotics.vercel.app/#pilot)

## Software for your workcell

- **Connect existing equipment.** Configure the robot controller, tooling,
  sensors, fixtures, and machine signals for your production task.
- **Turn instructions into policies.** Generate inspectable code against a
  defined skill interface and the cell’s operating constraints.
- **Review before motion.** Inspect, test, and approve the policy before
  releasing it to the robot.
- **Execute on premises.** Keep production data and policy processing on the
  factory network, with approved execution independent of cloud inference.
- **Expand across tasks.** Add related parts and workflows through the cell’s
  skill interface and approved policies.

## Industrial applications

| Application | Workflow | Deployment criteria |
| --- | --- | --- |
| Kitting | Place known components into assigned tray slots | Part selection, placement tolerance, missing parts, and shifted trays |
| Pick and place | Move parts between defined source and destination zones | Grasp success, position variation, occlusion, and occupied destinations |
| Machine tending | Load a known fixture using defined machine signals | Seating quality, interlocks, missing signals, and recovery |

Each deployment is configured for the robot, tooling, task, and controls on your
floor. Agree on cycle-time, quality, and recovery targets for that installation.

## Deployment

1. **Assess the cell.** Identify the robot, tooling, sensing, parts, task, and
   production targets.
2. **Configure the software.** Connect local compute, robot interfaces, allowed
   skills, and operator review.
3. **Validate and release.** Check nominal behavior, task variations, recovery,
   and acceptance criteria before execution.
4. **Expand.** Extend approved workflows to related parts, tasks, and cells.

Yugo’s pricing is a custom subscription per robot, covering task training and
agreed working hours. Integration and support are scoped for the installation. Start with your equipment and production goals through the
[deployment page](https://yugo-robotics.vercel.app/#pilot).

## Technology

### Robot training with GPT-6.3 Astra

We use OpenAI’s **GPT-6.3 Astra** in our robot-training workflow to develop and
evaluate task policies. GPT-assisted training and policy development are
separate from factory execution. Approved robot policies run locally without
live GPT calls in the motion loop.

Artificial Analysis reported **96 on AA-Robotics v0.1** for GPT-6.3 Astra on
December 11, 2026, the highest score it had measured on that benchmark at the
time. The result is attributed in the
[Artificial Analysis announcement](https://x.com/ArtificialAnlys/status/2131542968603668871)
and recorded on the
[AA-Robotics leaderboard](https://www.withplayground.ai/leaderboard/benchmarks/aa-robotics).
This is an external model evaluation, distinct from Yugo’s deployment results.

### Research foundation and industrial software

Yugo commercializes ideas from Apple’s **On Agentic Manipulation Policies
(AMP1)** research. The research uses models to write and run Python for sensing,
perception, and robot motion. Yugo’s industrial software connects inspectable
policies to cell integration, operator review, and approved local execution.

Read the [Apple AMP1 research](https://apple-aiml-research.github.io/ml-amp/) and
the [preserved upstream README](README-AMP1.md) for the original implementation,
setup commands, and citation. Yugo Robotics is independent of Apple, with no
affiliation or endorsement.

### Motion-time result

Yugo’s **founder-reported 4.3× motion-time advantage** compares against a VLA
baseline on one simulated task. It is separate from the external model
benchmark above. Complete cycle time, quality, and recovery are measured for
each task and cell.

### Developer resources

- [Quickstart](docs/quickstart.md)
- [Model configuration](docs/models.md)
- [Evaluation commands](docs/reproducing-the-paper.md)
- [Cell acceptance and on-premises verification](docs/yugo/industrial-validation.md)
- [Technical roadmap](docs/yugo/research-roadmap.md)

The included implementation uses Linux, NVIDIA GPUs, and configured model
endpoints. Choose model configuration and data flows appropriate to your
deployment. Factory data stays within the on-premises production boundary.

## Repository guide

| Area | Contents |
| --- | --- |
| [Robot software](src/amp/) | Policy generation, perception, motion, and evaluation code |
| [Documentation](docs/) | Setup, model configuration, and evaluation guides |
| [Industrial integration](docs/yugo/) | Task requirements, acceptance criteria, and deployment planning |
| [Website](website/README.md) | Public website, interactive workcell, and browser pitch |

For the public website, follow the
[local development and deployment guide](website/README.md).
Vercel hosts the website and browser pitch. Robot-policy execution runs in the
factory deployment.

## License

The original [license](LICENSE) and
[third-party acknowledgements](ACKNOWLEDGEMENTS) remain in this repository.
Refer to those notices for the terms covering the included code and dependencies.
