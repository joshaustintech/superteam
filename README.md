# superteam

Agents and skills for Claude Code that take a feature from a prompt to a design chosen by vote.

## Install

Clone the repo, then add your local clone as a marketplace and install from it:

```sh
git clone https://github.com/joshaustintech/superteam.git
claude plugin marketplace add ./superteam
claude plugin install superteam@superteam
```

To try it for one session without installing, run this from the project you want to use it in:

```sh
claude --plugin-dir /path/to/superteam
```

## Use

```
/superteam:superteam Add CSV export to the reports page
```

## How it works

```mermaid
flowchart TD
    user(["Feature prompt"]) --> lead["Lead (main thread)<br/>saves prompt.md"]

    lead -->|"verbatim prompt + summary"| opus & sonnet & haiku1 & haiku2

    subgraph planning ["Plan: each planner works alone"]
        opus["planner-opus<br/>low effort"]
        sonnet["planner-sonnet<br/>high effort"]
        haiku1["planner-haiku (first)<br/>extra high effort"]
        haiku2["planner-haiku (second)<br/>extra high effort"]
    end

    opus & sonnet & haiku1 & haiku2 --> plans[("plan-a.md to plan-d.md<br/>random letters, authors hidden")]

    plans --> vote["Vote: the same four planners each<br/>judge the three plans not their own"]
    vote -->|"four ballots"| tally{"Lead tallies:<br/>clear winner?"}
    tally -->|"yes"| design[["design.md<br/>winning plan, unchanged"]]
    tally -->|"tie"| tiebreak["Lead picks the tied plan<br/>most faithful to the prompt"]
    tiebreak --> design
    tally -.->|"tally and reasons"| votes["votes.md<br/>no voter names"]
```

1. **Lead.** The main thread saves your prompt and passes it, verbatim and summarized, to every planner.
2. **Plan.** Four planners each write their own plan:

   | Agent | Model | Effort | Count |
   | --- | --- | --- | --- |
   | `planner-opus` | Opus | low | 1 |
   | `planner-sonnet` | Sonnet | high | 1 |
   | `planner-haiku` | Haiku | extra high | 2 |

3. **Vote.** Each planner votes for the best plan other than its own. Plans carry random letters, so voters don't know who wrote them.
4. **Win.** The plan with the most votes becomes the design. The lead breaks ties.

It stops once the design is saved; it does not implement the feature yet.

## Output

Each run is saved in the project you run it from:

```
.superteam/<date>-<slug>/
  prompt.md               your prompt, verbatim and summarized
  plan-a.md … plan-d.md   the four competing plans
  votes.md                the tally and reasons, without voter names
  design.md               the winning plan
```

Commit `.superteam/` to keep the history, or add it to `.gitignore`.
