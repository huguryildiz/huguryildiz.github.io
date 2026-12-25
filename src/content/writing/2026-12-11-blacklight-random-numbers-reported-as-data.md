---
title: "Hundreds of papers report seeded random numbers as measured data"
date: 2026-12-11
description: "Blacklight screened source data from more than one million papers and found 500 cases where reported values matched a seeded random number generator, with no disclosure of simulation. Journals could screen machine-readable source data before acceptance."
excerpt: "Hundreds of published scientific papers report randomly generated numbers as measured data, according to Blacklight. Journals could require machine-readable source data and screen it before acceptance."
image: /assets/images/writing/blacklight-rng-data.webp
tags: [Research Integrity, Open Science, Scholarly Publishing]
linkedin: "https://www.linkedin.com/feed/update/urn:li:share:7537259757880020992/"
---

Hundreds of published scientific papers report randomly generated numbers as measured data, according to Blacklight.

After screening source data from more than one million papers, Blacklight identified 500 cases in which reported values matched the output of a seeded random number generator. Blacklight found no disclosure that those values were simulated. In one study, oxygen uptake values for 15 athletes matched rescaled NumPy output with seed 42 to 14 decimal places.

<figure class="post-figure">
  <img src="/assets/images/writing/blacklight-rng-data.webp" alt="Blacklight figure titled Hundreds of papers report randomly generated numbers as data. Left: the first 15 draws of np.random.randn with seed 42, plotted as a line. Right: a published plot of oxygen uptake for 15 athletes, in litres per minute between about 3.1 and 4.0, with the same up-and-down pattern. A footnote reads: PLOS One (2026), Fig. 1, deposited values equal 3.58 plus 0.25 times randn, seed 42." loading="lazy" width="1200" height="675">
  <figcaption>Left: the first 15 draws of NumPy's normal generator with seed 42. Right: the published oxygen uptake values, which equal 3.58 + 0.25 × those draws. Figure: Blacklight.</figcaption>
</figure>

Of the 500 papers, 168 appeared in *Nature Communications*, 47 in *PLOS One*, and 20 in *Nature*. These counts partly reflect which journals make source data available for bulk screening. The search also covered only a limited set of generators and seeds.

A match this precise is strong evidence of how the numbers were generated. How they ended up in the figure and which conclusions depend on them are questions for the authors and editors.

I'd like to see journals require machine-readable source data for empirical figures and tables and screen those files before acceptance. When a check flags a match, editors can ask authors to explain where the values came from and assess how they were used in the analysis while the manuscript is still under review.

Source: [Hundreds of papers report randomly generated numbers as data](https://blacklight.science/posts/papers-report-rng-data/) (Blacklight).
