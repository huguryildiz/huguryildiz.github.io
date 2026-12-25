---
title: "Anthropic bans the use of Claude to develop new cryptographic attacks"
date: 2026-12-09
description: "Anthropic's usage policy now prohibits using Claude to develop new ways to break widely used encryption or to solve the mathematical problems it relies on, also for approved researchers. If independent researchers cannot use the same tools, who audits the labs?"
excerpt: "Using Claude to search for new ways to break widely used encryption is now prohibited, also for approved researchers. One reason we trust cryptographic standards is that anyone can try to break them."
image: /assets/images/writing/anthropic-cryptographic-attacks-policy.webp
tags: [Cryptography, Post-Quantum Cryptography, AI Governance]
linkedin: "https://www.linkedin.com/feed/update/urn:li:share:7536390766814707712/"
---

According to an announcement Anthropic made on December 8, using Claude to search for new ways to break widely used encryption is now prohibited.

Developing better methods for the mathematical problems these systems rely on is also prohibited. The rule applies to approved researchers as well. Teaching published attacks, implementing cryptography and designing new schemes remain permitted.

<figure class="post-figure">
  <img src="/assets/images/writing/anthropic-cryptographic-attacks-policy.webp" alt="Screenshot of Anthropic's usage policy, section Universal Usage Standards, headed Do Not Develop Cryptographic Attacks. It prohibits using Anthropic's products to develop novel or improved methods to break widely used cryptography, including legacy or deprecated schemes, and to develop novel or improved techniques for solving the mathematical problems that widely deployed cryptography relies on. It states that learning about, teaching or explaining published work, implementing cryptography, designing new schemes and unrelated mathematical research are not prohibited." loading="lazy" width="800" height="1145">
  <figcaption>The new section of Anthropic's usage policy.</figcaption>
</figure>

What happened in the last ten days?

- **November 30:** Anthropic published a theoretical quantum attack on the lattice problems that ML-KEM and ML-DSA rely on. According to Cloudflare, a direct implementation would require billions of logical qubits.
- **December 2:** The NSA called for a faster transition to post-quantum cryptography. Eight technology companies backed the call.
- **December 5:** Anthropic and OpenAI announced together that they had separately found weaknesses in encryption currently in use. These weaknesses do not affect NIST's post-quantum standards.

The November attack is theoretical. It gives institutions no reason to delay the transition.

Anthropic warns that its safeguards may also block legitimate research in number theory.

One reason we trust cryptographic standards is that anyone can try to break them. If independent researchers cannot use the same tools for the same work, who will audit the labs?

Sources: [Usage Policy](https://www.anthropic.com/legal/aup), [changes to the cryptanalysis safeguards](https://claude.com/changelog/cyber-safeguards-cryptanalysis) and [joint statement with OpenAI](https://www.anthropic.com/news/joint-statement-cryptography) (Anthropic).
