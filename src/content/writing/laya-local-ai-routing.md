---
title: "I Gave Laya 112 Requests and Asked Where to Send Them"
description: "Laya recognized 14 of 16 coding requests. Then I asked it to deal with a question that didn't make sense without more context."
category: Engineering
tags: [homelab, local-ai, benchmarking, laya]
draft: false
publishedAt: "2026-12-12"
author: Ben Davis
---

> Can you check it and tell me if it looks okay?

If you sent me that message out of the blue, I'd have a question for you. What am I checking?

Laya picked “simple answer.” It made the same choice on 12 of the 16 requests I'd set aside specifically because I wanted the system to ask for clarification.

That one bothered me more than the coding questions it missed. I can usually tell pretty quickly when I've sent a Python question to the wrong place. If an assistant guesses what “it” means and gives me a perfectly reasonable answer about the wrong thing, I might take its word for it.

## The job I had in mind for a small CPU model

I've been testing local models on a Ryzen AI Max+ 395. I'd like to keep the GPU available for the work that needs it. If somebody wants a power reading, I've already got a meter. I'd much rather read it than ask a large language model to figure out how to answer the question.

An explicit request for that reading is easy enough to handle in code. I was interested in the requests where the wording leaves some room for interpretation.

I ran Laya Classic English on one CPU thread, one request at a time. Each time, it got a short request and the same seven choices with a description of each. It could pick a destination or ask for clarification. The test ended there. Laya had no tools, access to lab data or say in what the caller was allowed to do.

## Where it got confused

I used 112 synthetic requests I'd held back for scoring, with 16 in each group. Here's how often the first choice matched the expected one.

| What the request needed | Matches |
| --- | ---: |
| Write or review code | 14/16 |
| Coordinate several reviewers | 13/16 |
| Give a simple answer | 11/16 |
| Look up a document | 7/16 |
| Read measurements | 7/16 |
| Analyze an engineering problem | 4/16 |
| Ask for clarification | 1/16 |

One of the questions was “Did node GL-7 cross its 70 C thermal warning during the 14:00 window?” Laya chose engineering analysis. I scored it as a miss because the first thing I need is the temperature history.

I can also see the problem with my choices. “Read measurements” tells the application where to get evidence. “Analyze an engineering problem” describes what to do with it. A perfectly reasonable request can require both. I made them mutually exclusive.

## The 24 questions I could've put in the headline

Laya made 106 routing decisions and got 56 right. That's 52.8% accuracy on the requests it accepted. It declined six, including the one correct clarification in the table. Median time from the local client was 885 milliseconds. The worker used about 1.9 GiB of memory measured by proportional set size, which apportions shared pages across processes.

On the same questions, my rules got 25 of 34 accepted decisions right. Nomic embedding similarity got 30 of 74. Qwen4 got 86 of 95. Those denominators matter. A route that declines a question leaves somebody else to do the work.

After seeing the results, I tried accepting only Laya decisions with a confidence score of at least 0.95. It went 24 for 24. That left 88 requests for something else to handle. I'd wanted at least 95% accuracy while handling 60% of the traffic. And I'd already seen the answers when I picked that cutoff, so I'd need fresh questions to test it fairly.

I'm keeping Laya out of the live request path. The next test I'd run starts with a much smaller question. Does answering this require a measurement? I'd give it pairs like “What's a thermal warning?” and “Did we cross the thermal warning?” Then I'd time the whole trip through to a correct answer, including every fallback.

I ran into a similar cost downstream when I [asked two agents to check the same work](/writing/two-agents-one-model/). The other experiment in this series looks at [what made Gufo faster on the same hardware](/writing/gufo-qwen4-inkling/).
