# AI Research Trend Atlas

[![React](https://img.shields.io/badge/React-19-20232a?logo=react&logoColor=61dafb)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![Data sources](https://img.shields.io/badge/sources-ACL%20Anthology%20%2B%20conference%20sites-0f766e)](#data-sources)
[![Live demo](https://img.shields.io/badge/live-demo-2563eb)](https://likeacloud7.github.io/ai-trend/)

Find accepted main-conference papers at ACL, EMNLP, NAACL, COLM, NeurIPS, ICLR and ICML by topic, year and presentation type (Oral, Spotlight), and see how research topics have shifted since 2024.

The collector gathers accepted papers from 2023 onward, sorts them into 12 fields and their topics, marks orals and spotlights, and serves everything as a static site with search and an abstract reader. The interface is available in Korean and English; topic names are in English in both.

> This is an independent research utility. It is not affiliated with ACL Anthology, OpenReview, or any listed conference.

The collector checks every venue once a day and adds a conference's papers as soon as its accepted list is published. See [Automation](#automation).

## Live Demo

https://likeacloud7.github.io/ai-trend/

Every push to `main` and every daily collection publishes it again. See [Automation](#automation).

## Current Snapshot

| Metric | Value |
| --- | ---: |
| Main-conference papers | 63,046 |
| Orals / spotlights | 3,086 / 3,530 |
| Conferences | 7 |
| Years | 2023-2026 |
| Collected venue-years | 25 |

`data/run-summary.json` always holds the current numbers. A venue-year whose list is not published yet is recorded as `upcoming` or `not_published` in `data/source-status.json` instead of being fabricated.

## Features

The site has two views that share the chosen venues and topic.

### Paper finder

- **Topic browsing**: 12 fields, each split into topics. A paper can carry up to three topics and is found under each of them.
- **Venue, year and Oral / Spotlight filters** that combine freely. Every option shows how many papers it would give.
- **Reader** next to the list with the abstract, all authors, keywords, and links to the paper page and PDF.
- **Search** over titles, authors and keywords. `"quoted words"` must occur together.
- **CSV export** of the current list.
- **Keyboard**: `/` to search, up and down arrows to move through the list, `Esc` to close a panel.

### Research trends

Compares each year from 2024 with the latest one, for all venues or any selection of them.

- **Topic map and ranking**: how common each topic is now, and which ones gained or lost the most share.
- **Topic pairs** that increasingly appear in the same paper.
- **Title words** on the rise and in decline, and a box to compare up to five words of your own.
- **Language models**: which model names abstracts mention, and how much of each venue is about language models.
- **Venue profiles**: the share of every field at every venue.
- **Orals and spotlights**: topics picked more or less often than the average of their own conference.
- **Authors per paper**, first year against last.
- **Topic panel**: a chosen topic's share by year and venue, the topics it is studied with, and recent orals. Charts lead to the papers behind them, and nearly every chart can be read as a table.

### Both views

- **Korean and English**: the first visit follows the browser language, and the button in the top bar switches.
- **Shareable URLs** that keep the view and every filter.
- **Light and dark themes**, and a layout that works on a phone.
- **Daily automatic pickup**: a new accepted list is collected within a day of being published, and nothing already collected is ever dropped by a failed run.

## Data Sources

| Conference | Source | Tracks |
| --- | --- | --- |
| ACL | ACL Anthology event pages | Main, Findings |
| EMNLP | ACL Anthology event pages | Main, Findings |
| NAACL | ACL Anthology event pages | Main, Findings |
| COLM | colm.cc virtual conference site | Main conference |
| ICLR | iclr.cc virtual conference site | Main conference |
| ICML | icml.cc virtual conference site | Main conference |
| NeurIPS | neurips.cc virtual conference site | Main conference |

The site shows main-conference papers only. Findings papers are still collected and kept in `data/full`.

ACL-family pages use event URLs such as:

```text
https://aclanthology.org/events/acl-2025/
```

COLM, ICLR, ICML and NeurIPS use the accepted-paper list each conference publishes on its own site, then one page per paper for authors, abstract and topic area:

```text
https://neurips.cc/virtual/2026/papers.html
https://neurips.cc/virtual/2026/poster/<id>
```

Notes on the conference-site source:

- Until July 2026 ICLR, ICML and NeurIPS were read from the OpenReview API. That API now answers automated clients with a bot challenge, which the collector does not try to get around. Records collected from OpenReview earlier are kept and matched against the official lists, so their links still point to OpenReview.
- Only the main conference track is counted. Datasets and benchmarks, position papers, journal-track and blog-post tracks are detected from each site's own track pages and left out.
- Venue-years first collected from OpenReview (2023 to mid-2026) keep that list as the definition of the main track. An entry on the official list that is not in it is matched through the OpenReview link on its page: the same paper under its camera-ready title is merged, and a paper from a track the site does not list separately is set aside in `data/other-track-ids.json`.
- The collector reads only pages that each site's `robots.txt` allows, identifies itself, spaces its requests, and reads a bounded number of paper pages per run. A newly published conference therefore fills in over a few runs: titles appear at once, abstracts follow.
- ICLR 2023 used to include submissions that were not accepted. It is now limited to the 1,573 main-track papers on the official list.

### Orals and spotlights

| Venue-years | Where the marks come from |
| --- | --- |
| ICLR 2024-2025, ICML 2023-2025, NeurIPS 2023-2025 | The decision recorded on OpenReview |
| ICLR 2023 | "top 5% paper" (shown as Oral) and "top 25% paper" (shown as Spotlight) on each paper's page |
| COLM, ICLR, ICML and NeurIPS from 2026 | Oral and spotlight pages of the conference site |
| COLM 2024-2025 | Spotlight badges in COLM's accepted-paper archive |
| ACL 2025-2026, EMNLP 2023 and 2026, NAACL 2025 | The public programme spreadsheet linked from the conference site |

ACL 2023, ACL 2024, EMNLP 2024, EMNLP 2025 and NAACL 2024 have no list the collector can read, so their papers carry no mark. The site says so when a presentation filter is on. ACL-family conferences do not name spotlights.

Listed titles are matched to collected papers by title. A listed title without a match (a journal or datasets-track paper, or one renamed since) is skipped. The marks are stored in `data/presentations.json` by paper id, and a source that fails or shrinks never removes them.

## How the Site Loads

The lists hold more than 60,000 papers, so the browser never waits for all of them:

1. `index.html` already contains the first screen: the newest papers, every count, and the first abstract. The build works it out with the same code the browser runs.
2. Titles, topics and presentation marks of every venue follow (2.2 MB compressed), which is enough to browse and filter.
3. Authors and keywords come last (2.9 MB). A text search waits for them; the rest of the site does not.

A shared link loads the venues and years it asks for first. Every file has a version that changes with its content, and the browser keeps the lists, so a later visit downloads only the lists that changed. The interface font is cut down to the characters the site shows (`npm run fonts`).

## Topic Taxonomy

The taxonomy lives in [`scripts/taxonomy.mjs`](scripts/taxonomy.mjs), so it can be reviewed, edited, and versioned like code.

| Field | Topics |
| --- | --- |
| Language Models | Pretraining & Scaling, Architectures & Attention, Fine-tuning & Merging, RLHF & Preference Learning, Prompting & In-context Learning, Long Context & Memory, Diffusion Language Models |
| Reasoning & Agents | LLM Reasoning, Math & Theorem Proving, Code & Software, LLM Agents & Tool Use, Web & GUI Agents, Multi-agent Systems |
| Retrieval & Knowledge | RAG, Search & Ranking, Recommendation, Knowledge Graphs & Editing, Question Answering |
| Safety & Interpretability | Safety & Jailbreaks, Hallucination & Factuality, Bias & Fairness, Privacy & Unlearning, Interpretability, Uncertainty & Calibration, Robustness & Generalization |
| Evaluation & Data | Benchmarks, LLM-as-a-Judge & Metrics, Data Curation & Synthesis |
| NLP | Multilingual & Translation, Summarization & Generation, Dialogue & Personalization, Information Extraction & Parsing, Sentiment & Social Science, Linguistics & Cognition |
| Multimodal & Speech | Vision-Language Models, Video Understanding, Speech & Audio |
| Vision & Generation | Diffusion & Flow Models, Image & Video Generation, 3D & Rendering, Recognition & Segmentation, Representation Learning |
| RL & Robotics | Reinforcement Learning, Robotics & Embodied AI, Autonomous Driving, Bandits & Game Theory |
| Efficiency & Systems | Quantization & Compression, Fast Inference & Serving, Training Systems & Hardware |
| Theory & Methods | Optimization, Learning Theory, Probabilistic & Bayesian, Causal Inference, Graph Learning, Time Series & Tabular |
| Science & Applications | Biology & Chemistry, Medicine & Health, Physics, Climate & PDEs, Neuroscience & Brain, Law, Finance & Education |

Papers that match no phrase are listed under Other. The classifier matches phrases in the title, keywords and abstract. It is made for browsing, not as a definitive scientific taxonomy.

After editing the taxonomy, rebuild the dataset without touching the network:

```bash
ONLY=none npm run data:update
```

## How Trends Are Counted

- Shares are papers on a topic divided by all main-conference papers of that year. A paper can count for up to three topics, so shares add up to more than 100%.
- A venue is compared only if it was held in both the first and the last year. NAACL has no 2026 edition, so it is left out unless it is the only venue chosen, in which case 2024 is compared with 2025.
- A year joins the comparison once at least four venues have published their lists.
- A topic is called rising or falling only when the change is unlikely to be chance (two-proportion z of 2.58 or more) and counting only each paper's main topic points the same way. Papers match slightly more topics every year, which alone would make many shares creep up.
- Oral and spotlight rates are compared within the same conference and year, using only editions with a known list.
- Model names and language-model papers are counted from titles and abstracts, not full text.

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
| `npm run dev` | Prepare the files the browser loads, and start the local Vite app |
| `npm run build` | Prepare the files the browser loads, and build the production site |
| `npm run preview` | Preview the built site |
| `npm run data:update` | Check the sources, sort papers into topics, and write the JSON outputs |
| `npm run data:verify` | Validate the generated dataset and guard against lost venue-years |
| `npm run fonts` | Rebuild the small interface font after adding Korean text (needs Python with `fonttools` and `brotli`) |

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
| `data/presentations.json` | Oral and spotlight papers by id, with the page they came from |
| `data/run-summary.json` | Totals, the latest changes, and anything that needs attention |
| `public/data/summary.json` | Venues, years, fields, topics and the list of files to load |
| `public/data/papers/<venue>-<year>.json` | Compact rows of the main-conference papers |

The files the browser loads are derived from these by `data:update`, `dev` and `build`, and are not committed:

| Path | Purpose |
| --- | --- |
| `public/data/start.json` | The first screen, placed inside `index.html` |
| `public/data/browse/<venue>-<year>.json` | Titles, topics and presentation marks |
| `public/data/people/<venue>-<year>.json` | Authors and keywords, in the same order |
| `public/data/abstracts/` | Abstracts in small files, loaded when a paper is opened |
| `public/data/trends.json` | Counts behind the trends view |

Status values: `ok`, `partial` (list collected, some abstracts still to fetch), `stale` (the last refresh failed, cached papers kept), `upcoming` (not published yet), `not_published` (no proceedings for that year), `error`.

The outputs are deterministic. A run that finds nothing new changes no file.

## Repository Structure

```text
.
|-- .github/workflows/
|   |-- update-data.yml       # Daily collection
|   `-- publish.yml           # Builds and publishes the site
|-- data/
|   |-- full/                 # Full records per venue-year
|   |-- collection-log.json
|   |-- other-track-ids.json
|   |-- presentations.json    # Orals and spotlights
|   |-- run-summary.json
|   `-- source-status.json
|-- public/data/
|   |-- summary.json          # Venues, topics and file list
|   `-- papers/               # Compact rows per venue-year
|-- scripts/
|   |-- conferences.mjs       # The venues and where to find them
|   |-- sources/              # ACL Anthology, conference-site and presentation collectors
|   |-- lib/                  # HTTP client, text helpers, browser row format, trend counts
|   |-- taxonomy.mjs          # Topic taxonomy and classifier
|   |-- update-data.mjs       # Incremental collection and dataset builder
|   |-- build-site-data.mjs   # The files the browser loads
|   |-- build-fonts.py        # The small interface font
|   |-- verify-data.mjs       # Dataset integrity checks
|   `-- report-run.mjs        # Commit message and run report for the workflow
|-- src/
|   |-- App.jsx               # Page layout, venue strip and filters
|   |-- data.js               # Loading and keeping the data files
|   |-- papers.js             # Paper records and their order
|   |-- filters.js            # Filtering, counts, sorting and URL state
|   |-- trends.js             # Shares, changes and rankings for the trends view
|   |-- words.js              # How title words are split
|   |-- format.js             # Number formats and CSV export
|   |-- language.jsx          # Language switch
|   |-- fonts/                # Interface font and its license
|   |-- text/                 # Every interface text, in ko.js and en.js with the same keys
|   |-- components/           # Topic rail, paper list, reader
|   |   `-- trends/           # Trends page, charts and topic panel
|   |-- styles.css
|   `-- trends.css
`-- vite.config.js
```

## Automation

`.github/workflows/update-data.yml` runs every day at 05:17 UTC, and can be started by hand from the Actions tab with a venue filter.

1. `npm run data:update` checks the sources. Mondays use `REFRESH=full` to catch withdrawals and late corrections.
2. `npm run data:verify` checks the outputs and fails the run if a venue-year that was already collected has vanished or collapsed.
3. Changed data is committed with a message such as `data: add NeurIPS 2026 (7,911 papers)`. A run with nothing new commits nothing.
4. `npm run build` confirms the site still builds with the new data.
5. A source that has been failing for a week turns the run red, so GitHub notifies the repository owner. Collected papers are kept in the meantime.

`.github/workflows/publish.yml` verifies the data, builds the site and publishes it to GitHub Pages after every push to `main` and after every collection run.

Adding a venue is one entry in `scripts/conferences.mjs`. Next year's lists need no change: the year range ends at the current year.

## Interpreting the Data

This project optimizes for transparent trend analysis, not perfect bibliographic authority.

- Always follow each paper's source URL for canonical metadata.
- Some future conference-year pages may be missing because accepted lists have not been published yet.
- Every count covers the main conference track only.
- A newly listed paper can have a title but no abstract yet, so its topics may change once the abstract arrives.
- Topic classification is keyword-based and intentionally inspectable.
- Counts can change when conferences update their proceedings or accepted lists.

If you use this dataset for a report or blog post, cite the original paper pages alongside this project.

## Contributing

Contributions are welcome, especially:

- better topic taxonomy keywords,
- new conference collectors,
- source parsing fixes,
- interface improvements,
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
- Add oral lists for the ACL-family years that only publish a PDF programme.
- Add Parquet exports.
- Add manual review tooling for taxonomy calibration.
- Add stable citation metadata for dataset releases.

## Citation

If this project helps your work, please cite the repository and link to the live site:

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
