---
title: "Two Agents, One Model and a Question That Took Half a Second"
description: "Two reviewers working in parallel beat the same reviewers taking turns. I almost missed the more useful comparison with one call to Qwen4."
category: Engineering
tags: [homelab, local-ai, benchmarking, agents]
draft: false
publishedAt: "2026-12-12"
author: Ben Davis
---

I gave Qwen4 a short recovery procedure and asked which two things to check before comparing the number of restored records.

The answer was right there in the procedure. Verify the saved artifact's checksum. Mount the test volume read-only. Qwen4 gave me both steps and cited the source in 0.47 seconds.

Then I gave it some help.

## What the second reviewer did

I gave one agent the job of finding the first two steps. A second agent checked the order and the citation against the source. A coordinator read both responses and put together the final answer.

All three calls went to the same copy of Qwen4 running on [Gufo](/writing/gufo-qwen4-inkling/) with two slots available. Each reviewer got its own instructions and the same synthetic procedure. I tried the reviewers one after the other, then let them work at the same time. The coordinator had to wait for both either way.

| Approach | Time | Input and output tokens |
| --- | ---: | ---: |
| One call | 0.47 s | 230 |
| Reviewers taking turns, then coordinator | 3.06 s | 1,205 |
| Reviewers in parallel, then coordinator | 2.78 s | 1,205 |

Every version passed. Running the reviews together saved about a quarter of a second. Skipping the review saved another 2.31 seconds.

I think it's easy to miss that last comparison. Once I've decided to build a workflow with several agents, I can spend quite a bit of time figuring out how to make them work together faster. Meanwhile, the person who asked the question is still waiting for two lines from a document.

## I tried giving them harder work

I also ran an infrastructure review, a software review and an incident analysis. These were four small synthetic tasks in all, with one attempt per approach on this configuration. Each task counted once. Three model calls could earn one pass.

For the software review, all three approaches passed again. A single call took 0.94 seconds. The parallel workflow took 4.13 seconds, down from 4.85 seconds with the reviewers taking turns.

The infrastructure and incident tasks failed in all three versions. Across the four tasks, the single calls consumed 1,133 tokens. Each of the two review workflows consumed 5,293. All three approaches finished with the same two passes.

There are a couple of catches. I checked structured responses, source IDs and specific language in the findings. A reviewer could fail a check and stop the workflow before the coordinator got a turn. That makes a failed run look pretty quick. And a person might accept a perfectly good explanation my phrase checks missed. I didn't have anyone independently grade the answers for meaning.

## What would make the extra call worthwhile?

For the recovery question, both reviewers could read the same three steps. Changing their job titles didn't give either of them any new information.

I'd be much more interested in a case where one reviewer has the written recovery procedure and another has the results of the last restore test. If the procedure says to verify a checksum and the test record never mentions one, I want that discrepancy in the answer.

I'd give a single model call both sources, too. Then I'd measure which approach catches more discrepancies, how often it invents one and how long I wait for a usable answer. That's a test where I'd happily spend the extra two seconds if the second reviewer earned them.

For now I'd start with one call. That still leaves a question I [tested with Laya on the CPU](/writing/laya-local-ai-routing/). Can a smaller model spot the requests that need more help?
