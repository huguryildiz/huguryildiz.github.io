---
title: "Pretraining loss as a speed limit for frontier AI: Anthropic's reply"
date: 2026-12-07
description: "OpenAI proposed pretraining loss as a speed limit for frontier AI. Anthropic replied that the speedometer can miss capability gains: models with the same loss can differ in capability, and a loss cap invites Goodhart effects."
excerpt: "OpenAI proposed pretraining loss as a speed limit for frontier AI. Anthropic's reply: the speedometer can miss capability gains. A speed limit is only as good as its radar."
image: /assets/images/writing/pretraining-loss-speed-limit.webp
tags: [AI Safety, AI Governance, Reinforcement Learning, Optimization]
linkedin: "https://www.linkedin.com/feed/update/urn:li:share:7535799044053487617/"
---

OpenAI [proposed](/writing/perplexity-as-ai-safety-threshold/) pretraining loss as a speed limit for frontier AI. Anthropic's reply: the speedometer can miss capability gains.

GPT-4o and o1 share a reported loss of about 0.904. On Anthropic's capability index, they score 127 and 142.5, respectively.

<figure class="post-figure">
  <img src="/assets/images/writing/pretraining-loss-speed-limit.webp" alt="Two side-by-side charts of pretraining loss over time on a log scale, 2022 to 2027. Left, Anthropic: loss on Anthropic's codebase falls from about 0.31 for Claude 1 to about 0.24 for Fable 5.2, with internal models plotted lower. Right, OpenAI: loss on OpenAI's codebase falls from about 0.99 for GPT-3.5 to about 0.76 for GPT-6.2 Astra, with GPT-4o and o1 sharing one point near 0.90 and an unreleased internal model plotted lower. A note says datasets and units differ, so heights are not comparable between the two companies." loading="lazy" width="1200" height="675">
  <figcaption>Pretraining loss over time as reported by Anthropic and OpenAI. The two datasets differ, so the heights cannot be compared across companies.</figcaption>
</figure>

Why is a loss-only cap weak?

- Reinforcement learning (RL) can improve capabilities without changing pretraining loss.
- Once loss becomes a target, labs can make it look worse without making the model weaker. That's Goodhart's law.
- Cap one variable and the optimizer can shift effort to the others. A loss cap could favor more RL. Anthropic argues this may raise misalignment risk and calls the evidence preliminary.

Anthropic's alternative: track loss alongside post-training capability, monitor evasion, and how much AI speeds up AI research.

A speed limit is only as good as its radar. Today, only the drivers own one.

Source: [Measuring model capabilities for pacing the frontier](https://www.anthropic.com/research/measuring-capabilities-pacing-frontier) (Anthropic).
