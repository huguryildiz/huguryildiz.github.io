---
title: "Smale's ninth problem: a claimed strongly polynomial algorithm for linear programming"
date: 2026-11-25
description: "An OpenAI preprint claims a deterministic strongly polynomial algorithm for LP with arbitrary real coefficients, the ninth problem on Smale's 1998 list. The paper is attributed to an unnamed internal model, and the Lean formalization covers only rational inputs."
excerpt: "A 28-year-old question in linear programming is back on the table. An OpenAI preprint claims a deterministic strongly polynomial algorithm for LP with arbitrary real coefficients. The real test is independent review."
image: /assets/images/writing/smales-ninth-problem-cover.webp
tags: [Linear Programming, Operations Research, Optimization, AI for Math]
linkedin: "https://www.linkedin.com/feed/update/urn:li:ugcPost:7531436654050484224/"
---

A 28-year-old question in linear programming (LP) is back on the table.

In a November 24 preprint, OpenAI claims a deterministic strongly polynomial algorithm for LP with arbitrary real coefficients, answering the ninth problem on Smale's 1998 list. The operation count depends only on the numbers of variables and constraints, not on the size of the numbers.

<figure class="post-figure">
  <img src="/assets/images/writing/smales-ninth-problem-explainer.webp" alt="Three-panel explainer of Smale's ninth problem. Panel one shows a linear program, maximize c transpose x subject to Ax at most b, as a feasible polygon cut by six constraint lines with an objective vector. Panel two defines a strongly polynomial algorithm: the operation count is polynomial in the numbers of constraints and variables, with no dependence on coefficient magnitudes or bit lengths. Panel three asks whether such an algorithm exists for every linear program, marked as open." loading="lazy" width="1200" height="800">
  <figcaption>Smale's ninth problem in three steps: the linear program, the strongly polynomial requirement, and the open question.</figcaption>
</figure>

Why it could matter beyond LP:

- The same method covers convex QP and monotone LCPs.
- It claims polynomial time for simple stochastic games, another long-open problem relevant to verification and stochastic control.
- It returns exact certificates, useful for exact and verified optimization.

Caveats:

- The paper is attributed to an unnamed internal model.
- The Lean formalization covers only rational inputs.
- For Gurobi or CPLEX, the practical impact is nil for now. The result is asymptotic.

The real test is independent review.

- Preprint: [Strongly polynomial linear programming](https://github.com/openai/math/blob/main/preprints/Strongly-polynomial-linear-programming-November-24-2026/paper.pdf) (OpenAI)
- Lean scope: [openai/math, lean/docs/380.md](https://github.com/openai/math/blob/main/lean/docs/380.md)
