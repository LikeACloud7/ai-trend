# AI Research Trend Atlas

[![React](https://img.shields.io/badge/React-19-20232a?logo=react&logoColor=61dafb)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![Data sources](https://img.shields.io/badge/sources-ACL%20Anthology%20%2B%20conference%20sites-0f766e)](#data-sources)
[![Live demo](https://img.shields.io/badge/live-demo-2563eb)](https://likeacloud7.github.io/ai-trend/)

An open dashboard and data pipeline for tracking AI research trends across major conference accepted-paper lists.

AI Research Trend Atlas collects accepted papers from ACL, EMNLP, ICLR, ICML, NeurIPS, and NAACL from 2023 onward, classifies them into research-topic categories, and serves a searchable dashboard for exploring what the field is paying attention to.

> This is an independent research utility. It is not affiliated with ACL Anthology, OpenReview, or any listed conference.

The collector checks every venue once a day and adds a conference's papers as soon as its accepted list is published. See [Automation](#automation).

## Live Demo

Open the dashboard here:

https://likeacloud7.github.io/ai-trend/

The app is designed for quick answers to questions like:

- Which topic categories dominate accepted papers this year?
- How are LLMs, agents, multimodal models, safety, evaluation, and efficiency changing over time?
- How do topic distributions differ across ACL, EMNLP, ICLR, ICML, NeurIPS, and NAACL?
- Which papers sit behind each aggregate trend?

## Current Snapshot

The committed dataset currently contains:

| Metric | Value |
| --- | ---: |
| Papers | 73,629 |
| Conferences | 6 |
| Years | 2023-2026 |
| Collected venue-years | 22 |
| Dashboard data | `public/data/summary.json` plus one file per venue-year |

`data/run-summary.json` always holds the current numbers. A venue-year whose list is not published yet is recorded as `upcoming` or `not_published` in `data/source-status.json` instead of being fabricated.

## Features

- **Accepted-paper collection** from ACL Anthology event pages and the official ICLR, ICML and NeurIPS conference sites.
- **Daily automatic pickup**: a new accepted list is collected within a day of being published, and nothing already collected is ever dropped by a failed run.
- **Main / Findings split** for ACL-family venues where Findings volumes are available.
- **Topic classification** using an explicit, editable keyword taxonomy.
- **Corpus ledger**: a venue-by-year table that doubles as the filter for every chart.
- **What moved**: topics gaining and losing share year over year, and the title wording that is rising or fading.
- **Topic trends and venue profiles** as small multiples and a heatmap, each with a table view.
- **Paper search** over titles, authors and keywords, with quoted phrases, shareable URLs and CSV export.
- **Light and dark themes**, keyboard access, and a layout that works on a phone.

## Data Sources

| Conference | Source | Tracks |
| --- | --- | --- |
| ACL | ACL Anthology event pages | Main, Findings |
| EMNLP | ACL Anthology event pages | Main, Findings |
| NAACL | ACL Anthology event pages | Main, Findings |
| ICLR | iclr.cc virtual conference site | Main conference |
| ICML | icml.cc virtual conference site | Main conference |
| NeurIPS | neurips.cc virtual conference site | Main conference |

ACL-family pages use event URLs such as:

```text
https://aclanthology.org/events/acl-2025/
```

ICLR, ICML and NeurIPS use the accepted-paper list each conference publishes on its own site, then one page per paper for authors, abstract and topic area:

```text
https://neurips.cc/virtual/2026/papers.html
https://neurips.cc/virtual/2026/poster/<id>
```

Notes on the conference-site source:

- Until July 2026 these three venues were read from the OpenReview API. That API now answers automated clients with a bot challenge, which the collector does not try to get around. Records collected from OpenReview earlier are kept and matched against the official lists, so their links still point to OpenReview.
- Only the main conference track is counted. Datasets and benchmarks, position papers, journal-track and blog-post tracks are detected from each site's own track pages and left out.
- Venue-years first collected from OpenReview (2023 to mid-2026) keep that list as the definition of the main track. An entry on the official list that is not in it is matched through the OpenReview link on its page: the same paper under its camera-ready title is merged, and a paper from a track the site does not list separately is set aside in `data/other-track-ids.json`.
- The collector reads only pages that each site's `robots.txt` allows, identifies itself, spaces its requests, and reads a bounded number of paper pages per run. A newly published conference therefore fills in over a few runs: titles appear at once, abstracts follow.
- ICLR 2023 used to include submissions that were not accepted. It is now limited to the 1,573 main-track papers on the official list.

## Topic Taxonomy

Papers are assigned one primary category and may also carry secondary categories. The taxonomy lives in [`scripts/taxonomy.mjs`](scripts/taxonomy.mjs), so it can be reviewed, edited, and versioned like code.

Current categories include:

| Category | Examples of signals |
| --- | --- |
| LLMs & Foundation Models | language models, instruction tuning, scaling, LoRA |
| Agents & Tool Use | tool use, autonomous agents, workflows, multi-agent systems |
| Retrieval & Knowledge | RAG, retrieval, knowledge graphs, search, reranking |
| Multimodal & Vision-Language | VLMs, image-text, video-language, VQA |
| Reasoning & Planning | chain-of-thought, math reasoning, planning, code generation |
| Evaluation & Benchmarks | benchmarks, metrics, leaderboards, robustness |
| Alignment, Safety & Trust | hallucination, bias, privacy, jailbreaks, RLHF |
| Efficient AI & Systems | quantization, distillation, serving, latency, edge |
| Generative Models | diffusion, GANs, video generation, audio generation |
| RL, Robotics & Control | reinforcement learning, robotics, policies, control |
| Core NLP Tasks | translation, summarization, parsing, dialogue, NLI |
| Multilingual & Low-Resource | cross-lingual, dialects, typology, low-resource languages |
| Speech & Audio | ASR, TTS, speech translation, music, acoustic modeling |
| Data, Annotation & Synthetic Data | data curation, weak supervision, active learning |
| Interpretability & Analysis | probing, attribution, mechanistic interpretability |
| Optimization & Theory | convergence, learning theory, Bayesian methods |
| Domain AI & Science | medicine, biology, chemistry, climate, education |
| Other / General Methods | fallback when no stronger category matches |

The classifier is intentionally transparent. It is useful for trend exploration, not as a definitive scientific taxonomy.

## Quick Start

```bash
npm install
npm run data:update
npm run data:verify
npm run dev
```

The Vite dev server runs locally at:

```text
http://127.0.0.1:5173/
```

Build the static app:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Useful Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local Vite app |
| `npm run build` | Build the production dashboard |
| `npm run preview` | Preview the built dashboard |
| `npm run data:update` | Check the sources, classify papers, and write the JSON outputs |
| `npm run data:verify` | Validate the generated dataset and guard against lost venue-years |

`npm run data:update` is incremental. It re-checks the venue-years that can still change (the current year, last year until March, and anything that failed last time) and leaves the rest alone. Options are environment variables:

| Variable | Default | Meaning |
| --- | --- | --- |
| `REFRESH` | `auto` | `full` re-checks every venue-year |
| `ONLY` | all | Limit the run, e.g. `ONLY=neurips-2026,iclr-2027` |
| `DETAIL_BUDGET` | `3000` | Paper pages to read for abstracts in one run |
| `YEAR_START` / `YEAR_END` | `2023` / current year | Year range |
| `ALLOW_SHRINK` | none | Accept a list that lost more than a tenth of its cached papers, e.g. `ALLOW_SHRINK=iclr-2023` |
| `REQUEST_INTERVAL_MS` | `350` | Minimum gap between requests to one host |

```bash
REFRESH=full npm run data:update
ONLY=neurips-2026 DETAIL_BUDGET=10000 npm run data:update
```

## Generated Files

| Path | Purpose |
| --- | --- |
| `data/full/<venue>-<year>.json` | Full records per venue-year, abstracts included. This is also the collector's cache. |
| `data/source-status.json` | Collection status for each venue-year |
| `data/collection-log.json` | When each venue-year was first collected and last changed |
| `data/other-track-ids.json` | Official-list entries identified as position, journal or other non-main papers |
| `data/run-summary.json` | Totals, the latest changes, and anything that needs attention |
| `public/data/summary.json` | Everything the charts need: counts per venue, year, track and topic |
| `public/data/papers/<venue>-<year>.json` | Compact paper rows, loaded by the browser after the first paint |

Status values: `ok`, `partial` (list collected, some abstracts still to fetch), `stale` (the last refresh failed, cached papers kept), `upcoming` (not published yet), `not_published` (no proceedings for that year), `error`.

The outputs are deterministic. A run that finds nothing new changes no file.

## Repository Structure

```text
.
|-- .github/workflows/update-data.yml   # Daily collection
|-- data/
|   |-- full/                 # Full records per venue-year
|   |-- collection-log.json
|   |-- other-track-ids.json
|   |-- run-summary.json
|   `-- source-status.json
|-- public/data/
|   |-- summary.json          # Aggregates for the charts
|   `-- papers/               # Compact rows per venue-year
|-- scripts/
|   |-- conferences.mjs       # The venues and where to find them
|   |-- sources/              # ACL Anthology and conference-site collectors
|   |-- lib/                  # HTTP client, text helpers, aggregation
|   |-- taxonomy.mjs          # Topic taxonomy and classifier
|   |-- update-data.mjs       # Incremental collection and dataset builder
|   |-- verify-data.mjs       # Dataset integrity checks
|   `-- report-run.mjs        # Commit message and run report for the workflow
|-- src/
|   |-- App.jsx               # Dashboard shell and filters
|   |-- analytics.js          # Shares, trends and movers computed in the browser
|   |-- data.js               # Data loading and URL state
|   |-- components/           # Ledger, charts, paper list
|   `-- styles.css
`-- vite.config.js
```

## Automation

`.github/workflows/update-data.yml` runs every day at 05:17 UTC, and can be started by hand from the Actions tab with a venue filter.

1. `npm run data:update` checks the sources. Mondays use `REFRESH=full` to catch withdrawals and late corrections.
2. `npm run data:verify` checks the outputs and fails the run if a venue-year that was already collected has vanished or collapsed.
3. Changed data is committed with a message such as `data: add NeurIPS 2026 (7,911 papers)`. A run with nothing new commits nothing.
4. `npm run build` confirms the dashboard still builds with the new data.
5. A source that has been failing for a week turns the run red, so GitHub notifies the repository owner. Collected papers are kept in the meantime.

Adding a venue is one entry in `scripts/conferences.mjs`. Next year's lists need no change: the year range ends at the current year.

## Interpreting the Data

This project optimizes for transparent trend analysis, not perfect bibliographic authority.

- Always follow each paper's source URL for canonical metadata.
- Some future conference-year pages may be missing because accepted lists have not been published yet.
- ICLR, ICML and NeurIPS counts cover the main conference track only.
- A paper marked as awaiting details has a title but no abstract yet, so its topic may change once the abstract arrives.
- Topic classification is keyword-based and intentionally inspectable.
- Counts can change when conferences update their proceedings or accepted lists.

If you use this dataset for a report or blog post, cite the original paper pages alongside this project.

## Contributing

Contributions are welcome, especially:

- better topic taxonomy keywords,
- new conference collectors,
- source parsing fixes,
- dashboard UX improvements,
- validation checks,
- documentation and examples.

Suggested workflow:

```bash
git checkout -b feature/your-change
npm install
npm run data:verify
npm run build
```

For taxonomy changes, include a short note explaining what changed and why.

## Roadmap

- Add more conferences and workshops.
- Add per-conference topic trend pages.
- Add Parquet exports.
- Add topic co-occurrence views.
- Add manual review tooling for taxonomy calibration.
- Add stable citation metadata for dataset releases.

## Citation

If this project helps your work, please cite the repository and link to the live dashboard:

```bibtex
@software{ai_research_trend_atlas,
  title = {AI Research Trend Atlas},
  author = {LikeACloud7},
  url = {https://github.com/LikeACloud7/ai-trend},
  year = {2026}
}
```

## License

Released under the [MIT License](LICENSE).
