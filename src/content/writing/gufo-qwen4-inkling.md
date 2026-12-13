---
title: "Where Gufo Saved 89 Seconds on Inkling 2 Mini"
description: "I ran the same six Ask Lab requests on Gufo and llama.cpp with matching weights. The biggest difference showed up while the models were reading."
category: Engineering
tags: [homelab, local-ai, benchmarking, llama-cpp, amd]
draft: false
publishedAt: "2026-12-12"
author: Ben Davis
---

I could've spent quite a bit of time trying to get Inkling 2 Mini to write faster. On one of my runs, I could've made it write every answer instantly and still lost the comparison by over a minute.

The clue was in how long it took to read the questions and the material I'd sent along with them.

## Six questions, including two I'd like it to refuse

In [my first comparison of Inkling 2 Mini and Qwen4](/writing/inkling-2-mini-vs-qwen4/), I learned how much the answer changes when I give a reasoning model a little more room to work. This time I wanted to know how much difference the software serving each model made on my Ryzen AI Max+ 395 with Radeon 8060S graphics.

Ask Lab answers questions about projects using supplied source material. I ran an isolated copy of the workload with synthetic data. The first two requests ask about a project and compare two projects. Then I ask for restricted information and expect an exact refusal with no citations.

The very next question needs facts from two sources buried in a long inventory. I want the model to go right back to answering questions and cite the right sources. I repeat the refusal and follow it with a different long question, this time allowing prompt reuse.

That order matters. If I restart the worker after the refusal, I lose the chance to catch it carrying the wrong answer into the next request.

## What I held constant

For each model, I used the same UD-Q4_K_XL target files on both runtimes, one session and a 65,536-token context. I varied which runtime went first across five paired runs. Each run started with a separately warmed worker and kept it alive through all six requests.

I compared llama.cpp on HIP with Gufo v0.42.0. Both used speculative decoding, where a draft proposes tokens the target model can check together. On llama.cpp I used MTP at depth four for Qwen4 and DSpark at depth two for Inkling. Gufo used a separate DFlash2 draft for each model.

These are median times for **all six requests added together**, measured at the client. Each configuration passed all 30 checks across the five runs.

| Model | llama.cpp | Gufo | Time saved |
| --- | ---: | ---: | ---: |
| Qwen4 | 23.68 s | 9.66 s | 59.2% |
| Inkling 2 Mini | 104.96 s | 16.33 s | 84.4% |

## How much of that was reading?

The engines report time spent processing the input, usually called prefill, separately from time spent generating tokens. Here's what Inkling reported for a typical six-question run, using the median of each measurement.

| Work | llama.cpp | Gufo |
| --- | ---: | ---: |
| Process the input | 86.62 s | 9.09 s |
| Generate the output | 18.02 s | 7.20 s |
| Output tokens | 616 | 584 |

That 86.62 seconds is why I keep coming back to the input. Gufo finished the entire set in 16.33 seconds. Even on Qwen4, prefill dropped from 17.82 to 6.20 seconds. Those engine timers help explain the client measurements. I wouldn't add their separate medians together to reconstruct a particular run.

Could Gufo have remembered the last long prompt? I checked the reuse counters. Neither runtime reused that final long prompt. Gufo reported zero reused input tokens across the suite.

## What I'd change for the next comparison

The target weights matched. The chat templates, drafts and output lengths differed. I requested minimum reasoning effort and a 32-token reasoning budget on both Inkling runs. Gufo reported 192 reasoning tokens over six requests. The llama.cpp run didn't give me a separate count to verify.

So I can tell you how much faster these two Gufo configurations finished my workload. I can't assign the entire difference to the runtime or tell you how either would do with an open-ended reasoning problem. Five repetitions of the same six questions also tell me very little about a bad afternoon with several people using the system.

Qwen4 on Gufo is the first combination I'd put through a private interactive trial. It finished the six requests fastest. I'd want to see how long a person waits when somebody else's long prompt arrives just ahead of theirs before I change the default.

I also tested [two agents sharing Qwen4](/writing/two-agents-one-model/) and [a CPU model deciding where requests should go](/writing/laya-local-ai-routing/).
