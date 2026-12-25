---
title: "A claimed proof that the matrix multiplication exponent is exactly 9/4"
date: 2026-11-27
description: "An OpenAI preprint claims that the matrix multiplication exponent ω equals 9/4. The upper bound has independent human proofs; the exponent of the new lower bound is checked in Lean, but no named expert has reviewed it yet."
excerpt: "An OpenAI preprint claims the matrix multiplication exponent ω is exactly 9/4. The upper bound already has independent human proofs. The lower bound is new: its exponent is checked in Lean, but no named expert has reviewed it yet."
image: /assets/images/writing/matrix-multiplication-exponent.webp
tags: [Complexity Theory, Optimization, AI for Math]
linkedin: "https://www.linkedin.com/feed/update/urn:li:share:7531849654305640448/"
---

An OpenAI preprint claims the matrix multiplication exponent ω is exactly 9/4.

The exponent ω describes how fast two n×n matrices can be multiplied. The schoolbook method needs about n³ operations. Strassen reduced this to n^2.81 in 1969. Before this autumn, the best known bound was about n^2.371. Many researchers expected ω to be 2.

The 111-page preprint was produced by an internal OpenAI model. It makes two claims. The first is an upper bound: 9/4 can be reached over every field. Independent human proofs of this part already exist. The second is a lower bound: any algebraic circuit needs at least n^{9/4}/2 multiplications or divisions. This part is new.

The accompanying [Lean formalization](https://github.com/openai/math/blob/main/lean/docs/379.md) proves that the exponent is 9/4, also when division is allowed. It does not cover the explicit bound n^{9/4}/2. No named expert has reviewed the lower bound yet. The result also concerns algebraic circuits, not bit-level algorithms on real computers.

For optimization, the effect is on theory rather than practice. The best theoretical bounds for interior-point LP methods are stated in terms of ω. Practical solvers use sparse factorizations and do not depend on ω.

Preprint: [The matrix multiplication exponent is nine fourths](https://github.com/openai/math/blob/main/preprints/The-matrix-multiplication-exponent-is-nine-fourths-November-24-2026/paper.pdf) (OpenAI).
