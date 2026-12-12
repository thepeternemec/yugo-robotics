# Yugo Robotics

**On-premises robot intelligence for industrial cells.**

[![Stage: Research and validation](https://img.shields.io/badge/Stage-Research%20%26%20validation-525252?style=flat-square)](docs/yugo/research-roadmap.md)
[![Deployment target: On premises](https://img.shields.io/badge/Deployment%20target-On%20premises-171717?style=flat-square)](docs/yugo/industrial-validation.md#on-premises-verification)
[![Origin: Apple AMP1](https://img.shields.io/badge/Origin-Apple%20AMP1-171717?style=flat-square)](https://apple-aiml-research.github.io/ml-amp/)

Yugo Robotics builds on-premises robot intelligence for industrial cells. The
work originates from Apple's open AMP1 research; the product, integration, and
validation are Yugo's own. We are developing a path from task instructions to
inspectable robot policies that manufacturers can review, validate, and execute
inside their own factories.

Our focus is bounded industrial manipulation: **kitting, pick and place, and
machine tending**. The work combines applied research, customer discovery, and
physical workcell testing to establish where agentic policies can deliver
repeatable commercial value.

[Website](https://yugo-robotics.vercel.app/) ·
[Company pitch](https://yugo-robotics.vercel.app/pitch) ·
[Apple research](https://apple-aiml-research.github.io/ml-amp/)

## What we are building

- **On-premises policy authoring:** generate and process policies on factory
  hardware, keeping images, instructions, robot state, and policies on the local
  network.
- **An inspectable execution workflow:** constrain policies to a defined skill
  interface, review them before motion, and execute approved behavior locally.
- **Industrial integration:** connect policies to a specific robot, gripper,
  sensors, fixtures, and machine signals, with explicit task boundaries.
- **Evidence before scale:** measure task quality, motion time, complete cycle
  time, changeover effort, and recovery on real equipment.

These are the Yugo product direction and validation objectives. This
repository contains the AMP1 research implementation and Yugo's public
product presentation; it does not yet establish a production-ready Yugo
runtime, validated industrial deployments, or universal robot compatibility.

## Research origin and differentiation

Yugo is building the industrial layer: local authoring, inspectable policies,
cell integration, operator review, and approved local execution. The origin is
Apple's **On Agentic Manipulation Policies** (AMP1), which uses a model to write
and run Python code for sensing, perception, and robot motion. The published
approach keeps the model in an iterative action loop.
[Read the research](https://apple-aiml-research.github.io/ml-amp/).

Yugo is investigating a commercial architecture that separates local policy
authoring from approved local execution, removing live model calls from the
motion loop for suitable bounded tasks. Fully local authoring, review, and
execution are requirements to validate, rather than capabilities inherited
automatically from the upstream code.

**Speed objective:** the current Yugo positioning includes a
**founder-reported 4.3× motion-time advantage versus a VLA baseline on one
simulated task**. This is separate from Apple's published results. Reproducing
the comparison and testing complete physical-cell performance are explicit
research milestones.

## Research, go-to-market, and industrial testing

| Workstream | What we need to establish | Plan |
| --- | --- | --- |
| Applied research | Reproducible baselines, local model feasibility, policy boundaries, and measured speed/quality tradeoffs | [Research roadmap](docs/yugo/research-roadmap.md) |
| GTM research | A reachable first buyer, a costly recurring task, willingness to pay, and a repeatable pilot offer | [Go-to-market research](docs/yugo/go-to-market.md) |
| Industrial validation | Task acceptance on a defined cell, quality and recovery metrics, and verified on-premises operation | [Use-case testing plan](docs/yugo/industrial-validation.md) |

Start with **one task, one cell, and agreed acceptance criteria**. Expand only
after the technical result and the customer's operating economics support it.
The plans describe proposed work, not completed trials or signed customers.

## Repository guide

| Area | Contents |
| --- | --- |
| [`src/amp/`](src/amp/) | Upstream AMP1 research implementation |
| [`docs/`](docs/) | Research setup, model configuration, and reproducibility |
| [`docs/yugo/`](docs/yugo/) | Yugo commercialization and industrial validation plans |
| [`website/`](website/README.md) | Public website, interactive workcell concept, and browser pitch |
| [`README-AMP1.md`](README-AMP1.md) | Preserved upstream research README and commands |

## Setup

For research, follow the [upstream AMP1 setup](README-AMP1.md#setup) and
[quickstart](docs/quickstart.md). The published research setup uses Linux,
NVIDIA GPUs, and configured model endpoints. See [model configuration](docs/models.md)
for hosted and self-hosted options. Do not send factory data to an external
model endpoint when evaluating the Yugo on-premises architecture.

For the website, follow [local development and deployment](website/README.md).
Vercel serves the public marketing site; it is not the proposed robot-policy
processing environment.

## Running evaluations

The existing [paper reproduction guide](docs/reproducing-the-paper.md) documents
upstream evaluation commands. The [Yugo testing plan](docs/yugo/industrial-validation.md)
defines the additional evidence needed for commercial workcells. No industrial
trial results are asserted by these planning documents.

## Citation

Please credit the original authors when using AMP1. The complete citation is in
[the upstream README](README-AMP1.md#citation), alongside the
[research project](https://apple-aiml-research.github.io/ml-amp/).

## License and attribution

Yugo Robotics is an independent commercialization effort based on
[Apple's AMP research repository](https://github.com/apple-aiml-research/ml-amp),
with no affiliation with or endorsement by Apple. The original research code,
[license](LICENSE), [third-party acknowledgements](ACKNOWLEDGEMENTS), and
[research README](README-AMP1.md) remain available. Refer to those notices for
the terms covering the research code and its dependencies.
