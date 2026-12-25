---
title: "paper-lector: an open skill for deciding which papers to read and where to start"
date: 2026-11-04
description: "paper-lector is an open skill for Claude Code and Codex. It searches OpenAlex, ranks a set of PDFs against fixed formulations of a research question, and proposes a reading order with page ranges. It draws no conclusions."
excerpt: "We released paper-lector, an open skill for Claude Code and Codex that helps you decide which papers to read and where to start. A high rank shows textual similarity to the question; only reading the paper shows whether it answers it."
image: /assets/images/software/paper-lector-social-preview.webp
tags: [Literature Review, Research Methods, Open Science, Open Source]
linkedin: "https://www.linkedin.com/feed/update/urn:li:ugcPost:7523817262286368768/"
---

We released **paper-lector**, an open skill for Claude Code and Codex that helps you decide which papers to read and where to start.

- It queries OpenAlex by keyword, semantic similarity, citing works and references, and retrieves the open-access PDFs.
- It ranks a set of PDFs against several fixed formulations of the research question and proposes a reading order with page ranges for each paper (e.g. "pp. 2–3, then 16–17").
- It does not draw conclusions. A high rank indicates textual similarity to the question; whether a paper answers the question can only be established by reading it.

The tool has five modes:

- **discover**: orientation in an unfamiliar field
- **novelty-check (kill search)**: an attempt to refute a claim against prior work, reported as a scoped verdict with page references rather than a novelty score
- **test**: a small pilot study, or an assessment of what a result supports
- **position**: a positioning table and a draft related-work section
- **search-rank**: the underlying scripts, run independently

Ranking uses BM25 and Voyage embeddings to select passages, a reranker to score them, and reciprocal rank fusion to combine the queries. An offline embedding option is available for users who prefer not to use an API key.

Several design rules take priority over features. Every search is displayed before it runs, unless the user asks it to search on its own. No paid service is called without approval. A search that returns nothing is never reported as evidence of originality. Each run is stored as local files with the information required to reproduce it: the fixed queries, a SHA-256 hash of every PDF, and software versions.

On 48 LitSearch questions, each with one target paper among about 20 on-topic PDFs, the target ranks in the top 3 for 75% of cases, against 16% for a random order. This benchmark covers ML/NLP only, so performance in other fields has not yet been measured.

We would welcome reports of where it fails, particularly from colleagues outside computer science.

Code: [github.com/huguryildiz/paper-lector](https://github.com/huguryildiz/paper-lector)
