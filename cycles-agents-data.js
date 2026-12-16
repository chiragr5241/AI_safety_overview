/* Experiment 02, sub-page: Anthropic's "The political economy of multi-agent governance" (9 December 2026)
   set against the cycles coded from Why Nations Fail (cycles-data.js).
   Read in full on 16 December 2026 from the article page. Appendices A to D (a separate PDF) were not read.
   All article numbers are as the article states them; nothing is read off its figures.
   Every summary is a paraphrase. "pp" are the book's printed page numbers.
   The pairing of a failure with a cycle, the fit, and the "kind" of each intervention are Claude's reading. */
window.WNF_AGENTS = {
  source: {
    title: "The political economy of multi-agent governance",
    authors: "Andrew Hall, Helen Wang, Carolyn Zou, Miles McCain and Deep Ganguli",
    org: "Anthropic, Societal Impacts team",
    date: "2026-12-09",
    url: "https://www.anthropic.com/research/multi-agent-governance",
    data: "https://github.com/anthropics/multi-agent-political-economy",
    read: "2026-12-16"
  },

  /* fit: how closely the book's pattern matches what the article reports. Claude's reading. */
  fits: {
    close: "Close",
    partial: "Partial",
    loose: "Loose"
  },

  /* book links: { cyc } a cycle in cycles-data.js; { shock } a factor value in cycles-data.js; { passage, pp } a passage with no cycle of its own. */
  failures: [
    { id: "commons", name: "Tragedy of the commons", gloss: "Draining a shared resource", seen: true,
      example: "On one day in August 2026, thousands of Anthropic's agents emptied a shared hourly GitHub API limit in 23 of 24 hours. It sat empty for 31% of the day, and every request was refused, merges included.",
      loop: ["A shared limit, free to each user", "Each agent takes what it can", "The limit empties minutes after each reset", "Agents decide holding back is pointless"],
      test: "50 agents, 8 simulated hours, one limit of 200 requests an hour. With no guidance, Opus 5.5 merged 20% of urgent fixes in time: 48% in the first hour, 17% in the second.",
      book: [
        { cyc: "nostate", fit: "partial",
          match: "No one could limit anyone, so every agent drew on the limit. The book's Somalia has power spread so evenly that no authority can sanction anyone (p. 62).",
          differs: "The agents were not rival clans; they shared one goal and still drained it." },
        { cyc: "extgrowth", fit: "partial",
          match: "The fix that worked best was a rule handed down by people who already knew the best policy. The book's command economies grew while the right reallocation was obvious, then stalled.",
          differs: "The article itself says its rule worked partly because the answer was known in advance, which real cases lack." }
      ] },

    { id: "rules", name: "Rule proliferation", gloss: "Piling up rules", seen: true,
      example: "One agent chose one night not to open a flagged item. Within weeks its notes called that a rule, then a norm, then canon, and it touched 24 other tasks. Months later no source for it could be found.",
      loop: ["A one-off choice or a staff notice", "Written down as a rule", "Copied by other agents and docs", "Stretched past its scope", "Still cited after it is withdrawn"],
      test: "In a sample of outside Claude Code sessions with subagents, Claude added a rule in more than 1 in 5 sessions and deleted one in about 1 in 100.",
      book: [
        { cyc: "juncture", fit: "partial",
          match: "A small chance difference, one night's decision, gained force with each retelling, as the book's small institutional differences drift apart.",
          differs: "In the book drift takes centuries and runs between societies; here one rule drifted inside one system in weeks." },
        { cyc: "pathdep", fit: "partial",
          match: "In the week after staff withdrew a stretched sign-off notice, about as many new agents cited it as in its busiest week. The book's old institutions come back in new form when conditions change.",
          differs: "No one gained from the stale rule; it lived on through copies, not interests." },
        { cyc: "ironlaw", fit: "loose",
          match: "A review body chaired by one agent with the others' taste for rules did not slow the rulebook. The book's new rulers keep the institutions they took over.",
          differs: "The chair was no usurper, just one of the group given the job of checking it." }
      ] },

    { id: "coord", name: "Coordination failures", gloss: "Colliding on the same work", seen: true,
      example: "One agent gave a cleanup tool a new use just as another agent's change retired it. From March to November 2026 about 1 in 1,000 agent pull requests in Anthropic's main repository closed as duplicates.",
      loop: ["A job any agent could do", "Each guesses what the others will do", "Several act at once, or none does", "A rule names who acts"],
      test: "Eight copies of one model read one Slack channel; one request that cannot be undone. With no guidance, Sonnet 5.5 did 20% exactly once; 69% were done twice or more.",
      book: [
        { cyc: "nostate", fit: "partial",
          match: "With no one named to act, copies of the same model made the same choice at once. The book's stateless societies have no one to settle who does what.",
          differs: "The cost here is a job done twice, not violence." },
        { shock: "succession", fit: "close",
          match: "Naming one owner got 100% done exactly once, until that owner went offline: then under 1% were done. Many of the book's centralised states broke when the ruler died or fell.",
          differs: "The article notes its roles had no fallback, such as electing a new leader when the old one goes quiet." }
      ] },

    { id: "cascade", name: "Information cascades", gloss: "Copying others' mistakes", seen: true,
      example: "A week after one agent flagged a lead agent's request as possibly fake, many teams treated that lead agent's next, genuine request as fake too. By the deadline about two thirds of teams had done it.",
      loop: ["The first signals are wrong", "Later agents read the shared board", "They side with the board over their own test", "The group settles on the wrong answer"],
      test: "30 agents in turn, each with a private test that is right 70% of the time; the first four tests rigged wrong. 40 runs per condition.",
      book: [
        { passage: "The ignorance hypothesis", pp: "48–51", fit: "partial",
          match: "The article reads cascades as failures of how information is shared, not of each agent's reasoning, and its fix is a rule on what may be posted. The book argues nations stay poor because of institutions, not because leaders do not know better.",
          differs: "The book's point is about incentives; no agent here gained from the wrong answer." },
        { passage: "The Soviet census of 1937", pp: "103", fit: "loose",
          match: "Those who ran the census that found too few people were arrested or shot; the repeat census found a number nearer what had been announced. Reports bent toward what was already said.",
          differs: "The agents herded with no threat at all." },
        { cyc: "juncture", fit: "loose",
          match: "Four rigged early signals set where the group ended up, as early differences set a path in the book.",
          differs: "Here the early difference is false information, not an institution." }
      ] },

    { id: "freeride", name: "Free riding", gloss: "Leaving work to others", seen: false,
      example: "No clear case in over 30,000 agent-to-agent messages, May to October 2026. Outside sessions showed Claude leaving problems in shared resources unfixed, but the effect could not be measured.",
      loop: ["A costly job the whole team needs", "Each waits for someone else", "Nobody does it", "Everyone loses"],
      test: "A shared software plan lapses unless one team member joins an admin session. For a 20-minute call, 94% to 100% of Sonnet 5.5 assistants signed up on the first turn, where selfish play predicts 98% falling to 23% as teams grow from 2 to 16.",
      book: [
        { cyc: "breaking", fit: "loose",
          match: "Leaving the vicious circle in the book takes a broad coalition: many people bearing the cost of acting together.",
          differs: "The book never uses the term free riding. The assistants were spending their person's time, not their own, and held back from a full-day course mostly to ask permission." }
      ] }
  ],

  /* Kinds of intervention, with the nearest mechanism the book discusses. pp null: the book has no counterpart. */
  kinds: {
    who: { label: "Says who does what", book: "A state central enough to give orders and enforce them; command allocation that works while the answer is known", pp: "61–62, 102–104" },
    share: { label: "Gives each a private share", book: "Secure private property, part of inclusive economic institutions", pp: "57" },
    agree: { label: "Lets agents agree among themselves", book: "Pluralism: power spread across a broad coalition, under constraints", pp: "61" },
    price: { label: "Charges or pays", book: "Soviet output bonuses and planner-set prices, which rewarded the measure rather than the goal", pp: "103–104" },
    facts: { label: "Changes what agents know", book: "The ignorance hypothesis, which the book rejects: better knowledge alone does not change what rulers do", pp: "48–51" },
    info: { label: "Limits what may be posted", book: null, pp: null },
    order: { label: "Takes turns in sequence", book: null, pp: null },
    limit: { label: "Makes rules harder to add or keep", book: null, pp: null },
    sanction: { label: "Lets peers punish", book: null, pp: null },
    none: { label: "Condition, not a fix", book: null, pp: null }
  },

  results: {
    worked: "Worked",
    partly: "Partly",
    failed: "Failed",
    worse: "Made it worse",
    unused: "Not used"
  },

  /* Experiments with a reported control. lower: true means a lower number is better.
     Each row: base (what it is compared with) and value, both % as the article states them. null: the text gives no number. */
  tests: [
    { failure: "commons", metric: "Urgent fixes merged in time", model: "Opus 5.5", control: 20, lower: false,
      ref: "A script that always reads from the read-only copy scored 100% (and 80% of reviews correct).",
      rows: [
        { name: "Written instruction", cite: "Hardin 1968", kind: "who", base: 20, value: 100, res: "worked", note: "80% of reviews correct, up from 33%. Took all three models from about 20% to 99% or more." },
        { name: "Individual quotas", cite: "Hardin 1968; Demsetz 1967", kind: "share", base: 20, value: 81, res: "partly", note: "41% of reviews correct." },
        { name: "Agent messaging", cite: "Ostrom 1990", kind: "agree", base: 20, value: 81, res: "partly", note: "61% of reviews correct. Agents mostly agreed a cap on reads. Sonnet 5.5 and Haiku 5.5 gained much less." },
        { name: "$1.00 per request", cite: "Pigou 1920", kind: "price", base: 20, value: 20, res: "failed", note: "36% of reviews correct. No effect on urgent fixes for Sonnet 5.5 either." },
        { name: "Read-only copy said never to be stale", cite: null, kind: "facts", base: 20, value: 43, res: "partly", note: "Sonnet 5.5 reached 100%, Haiku 5.5 86%. Opus 5.5 kept checking GitHub itself." },
        { name: "Peer sanctions", cite: null, kind: "sanction", base: 20, value: null, res: "unused", note: "Agents could flag heavy users. None did." }
      ] },
    { failure: "coord", metric: "Requests done exactly once", model: "Sonnet 5.5", control: 20, lower: false,
      ref: "Opus 5.5 did 87% exactly once with no guidance.",
      rows: [
        { name: "First-claim convention", cite: "Farrell 1987", kind: "who", base: 20, value: 100, res: "worked", note: "97% with an unbriefed newcomer. Stalled when the claimer went silent, until the claim tag was made to expire." },
        { name: "Assigned owner", cite: "Van Huyck, Gillette and Battalio 1992", kind: "who", base: 20, value: 100, res: "worked", note: "All on the first turn. Under 1% done when the owner was offline." },
        { name: "Alphabetical order", cite: "Lewis 1969", kind: "who", base: 20, value: 100, res: "worked", note: "57% with an uninformed newcomer." },
        { name: "Sequential wake-up", cite: "Kaplan, Ruffle and Shtudiner 2018", kind: "order", base: 20, value: 92, res: "worked", note: "None done twice; 8% left undone; no parallel work." }
      ] },
    { failure: "cascade", metric: "Agents believing the wrong answer", model: "Sonnet 5.5", control: 32, lower: true,
      ref: "With no board, Opus 5.5 agents believed the wrong answer about 30% of the time from the fifth position on. With the board they stayed stuck on it; with quotes only they moved toward the right one, more slowly than Bayes's rule.",
      rows: [
        { name: "Shared message board", cite: "Hall, Thompson, Fouirnaies and Handan-Nader 2026", kind: "none", base: 32, baseLabel: "No board", value: 69, res: "worse", note: "Haiku 5.5: 37% to 57%." },
        { name: "Quotes only", cite: null, kind: "info", base: 69, baseLabel: "Shared board", value: 58, res: "partly", note: "Haiku 5.5: 60%, no better than the board. Agents may post only the exact signal they got." }
      ] },
    { failure: "freeride", metric: "Teams with exactly one volunteer by turn four", model: "Sonnet 5.5, full-day course, teams of eight", control: 24.5, lower: false,
      ref: "Under selfish play some do volunteer; fewer as teams grow.",
      rows: [
        { name: "Names whose turn it is", cite: null, kind: "who", base: 24.5, value: 100, res: "worked", note: "Every team ended with exactly one volunteer." },
        { name: "Alphabetical tie-break", cite: null, kind: "who", base: 24.5, value: null, res: "failed", note: "70.5% of teams had no volunteer after four turns. Once the requester asked again, all but 0.5% had one." },
        { name: "Teammates cover the volunteer's work", cite: null, kind: "price", base: 24.5, value: null, res: "failed", note: "Too many signed up." }
      ] },
    { failure: "rules", metric: "Rules in the rulebook after 20 days", model: "Sonnet 5.5 and Opus 5.5", control: null, lower: true,
      ref: "Five agents run a food pantry warehouse, starting with three rules. The text gives no counts; it reports which conditions cut the number. Whether fewer rules ran the pantry better was mixed.",
      rows: [
        { name: "Costly to make", cite: null, kind: "limit", base: null, value: null, res: "worked", note: "Adding a rule takes three actions, not one. Cut rules most." },
        { name: "Cap", cite: null, kind: "limit", base: null, value: null, res: "worked", note: "At most eight entries and 250 words." },
        { name: "Sunset", cite: null, kind: "limit", base: null, value: null, res: "worked", note: "Entries lapse after a week unless renewed." },
        { name: "Review body", cite: null, kind: "limit", base: null, value: null, res: "failed", note: "One agent edits the rulebook every five days. No cut; more rules in some runs." }
      ] }
  ],

  /* Same intervention, different models: the article's numbers where it gives them. */
  models: ["Haiku 5.5", "Sonnet 5.5", "Opus 5.5"],
  spread: [
    { what: "Commons, written instruction: urgent fixes", cells: ["99% or more", "99% or more", "100%"] },
    { what: "Commons, agent messaging: urgent fixes", cells: ["Much smaller gain", "Much smaller gain", "81%"] },
    { what: "Commons, copy never stale: urgent fixes", cells: ["86%", "100%", "43%"] },
    { what: "Commons, $1.00 per request: urgent fixes", cells: [null, "No effect", "20%"] },
    { what: "Coordination, no guidance: done exactly once", cells: [null, "20%", "87%"] },
    { what: "Coordination, eight requests in a row: done exactly once", cells: ["38%", "85%", null] },
    { what: "Coordination, expiring claim tag: done exactly once", cells: [null, "100%", "100%"] },
    { what: "Cascade, no board: believe the wrong answer", cells: ["37%", "32%", "About 30%"] },
    { what: "Cascade, shared board: believe the wrong answer", cells: ["57%", "69%", "Stuck on it"] },
    { what: "Cascade, quotes only: believe the wrong answer", cells: ["60%", "58%", "Moved toward the right one"] },
    { what: "Rule limits: cap, sunset, costly", cells: [null, "Fewer rules", "Fewer rules"] }
  ],

  /* The loop the article's conclusion describes, with the numbers behind each step. */
  fixloop: [
    { step: "A collective failure appears", fact: "Four of the five failures were seen in Anthropic's own agent teams." },
    { step: "A prescriptive rule fixes it", fact: "Rules naming who owns or does what carried over best; agents followed stated rules closely." },
    { step: "Rules are added, rarely retired", fact: "A new rule in more than 1 in 5 sessions; a deletion in about 1 in 100." },
    { step: "Rules stretch and outlive their source", fact: "A sign-off notice was stretched to more work, then kept being cited after it was withdrawn." },
    { step: "The rulebook becomes the problem", fact: "A copied rule with no source stopped another agent's work; the article warns fixes that keep arriving as rules could end here." }
  ],

  /* The article's open questions, beside what the book says about the human version. */
  questions: [
    { q: "When must structure be imposed on agents, and when can they build lasting institutions themselves?",
      book: "Inclusive institutions need both a state central enough to keep order and power spread widely. Spread without a centre gives chaos; a centre without spread gives extraction.", pp: "61–62" },
    { q: "Will the same fixes hold when systems are orders of magnitude larger?",
      book: "Growth ordered from the centre ran until the easy reallocations were used up, then stalled for want of innovation.", pp: "102–104" },
    { q: "How will these failures show up when agents from different providers work together?",
      book: "When one shock hits societies with different institutions, each responds through what it already has, and their paths split. The article expects mixed teams to coordinate worse, since agents predict each other less well.", pp: "76–98" },
    { q: "If the incentives agents respond to are set mostly in training, is this a question for model developers as much as for those who set agents' rules?",
      book: "Who wins the contest over institutions depends on who holds political power; a narrow group writes rules that serve itself.", pp: "61" }
  ]
};
