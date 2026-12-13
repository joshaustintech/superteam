# superteam

Agents and skills for Claude Code that take a feature from a prompt to a tested implementation: planners compete on the design, then the winner is built and validated.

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

The main thread is the **lead**. It saves your prompt and passes it, both verbatim and summarized, to the other agents. The verbatim prompt always has the final say.

### 1. Choose a design

```mermaid
flowchart TD
    user(["Your prompt"]) --> lead["Lead (main thread)<br/>saves prompt.md"]
    lead -->|"verbatim prompt + summary"| planning

    subgraph planning ["Plan: four planners, each working alone"]
        opus["planner-opus<br/>fewest lines of code"]
        sonnet["planner-sonnet<br/>most readable code"]
        haiku1["planner-haiku, first<br/>invalid state unrepresentable"]
        haiku2["planner-haiku, second<br/>invalid state unrepresentable"]
    end

    planning --> plans[("plan-a.md to plan-d.md<br/>random letters, no author names")]
    plans --> vote["Vote: the same four planners each pick<br/>the best of the three plans not their own"]
    vote -->|"four ballots"| tally{"Lead tallies:<br/>tie?"}
    tally -->|"no"| design[["design.md<br/>winning plan, unchanged"]]
    tally -->|"yes"| tiebreak["Lead picks the tied plan<br/>most faithful to the prompt"]
    tiebreak --> design
    tally -.-> votes["votes.md<br/>tally and reasons, no voter names"]
    design --> next(["Build and validate"])
```

| Agent | Model | Effort | Count | Designs for |
| --- | --- | --- | --- | --- |
| `planner-opus` | Opus | low | 1 | Fewest lines of code |
| `planner-sonnet` | Sonnet | high | 1 | Most readable code |
| `planner-haiku` | Haiku | extra high | 2 | Making invalid state unrepresentable, at any cost |

These priorities shape the plans only. When voting, every planner uses the same criteria: fidelity to the prompt, correctness, completeness, and avoiding unnecessary complexity.

### 2. Build and validate

```mermaid
sequenceDiagram
    participant L as Lead
    participant I as implementer
    participant V as validator
    participant B as builder

    L->>I: verbatim prompt, summary, design.md
    I->>V: spec
    Note over V: writes failing unit tests<br/>and validation.md
    V-->>I: test files and test command

    loop until the validator approves
        I->>B: tests, plus any validator feedback
        Note over B: codes until the tests pass
        alt a test looks wrong
            B-->>I: DISPUTE
            I->>V: dispute
            V-->>I: ruling, test fixed if needed
        else tests pass
            B-->>I: GREEN
            I->>V: review
            Note over V: runs the tests, reads the diff,<br/>checks prompt and design
            alt blocking problem found
                Note over V: adds or edits tests,<br/>confirms they are red
                V-->>I: VERDICT: CHANGES<br/>message + red tests
            else no blocking problems
                Note over V: writes review-notes.md
                V-->>I: VERDICT: APPROVED
            end
        end
    end

    I-->>L: APPROVED, or BLOCKED if an agent can't run
    Note over L: on APPROVED, reruns the tests<br/>then reports to you
```

| Agent | Model | Effort | Role |
| --- | --- | --- | --- |
| `implementer` | Haiku | medium | Launches the other two and relays every message between them |
| `validator` | Opus | low | Writes the unit tests, decides when the work is done, and leaves notes for code reviewers |
| `builder` | Sonnet | high | Writes the code until the tests pass |

The implementer stays active for the whole loop. The validator and builder don't: each arrow to one of them launches a fresh instance, which does that one job, replies, and stops. `validation.md` carries the history from one to the next. Passing tests alone don't finish the run: the validator has to agree that your prompt is implemented in full, according to the design.

The validator blocks on obvious problems, such as a missing requirement, a wrong result, or a weakened test, and can send the work back as many times as it needs to. Each time, it hands back a message and unit tests that fail because of the problem. Smaller points, such as style or structure, don't hold up approval. They go into `review-notes.md`, along with what was validated and what couldn't be checked, for code reviewers to pick up later.

The run reports `BLOCKED` only if an agent can't run. Either way, changes are left uncommitted for you to review.

## Output

Each run is saved in the project you run it from:

```
.superteam/<date>-<slug>/
  prompt.md               your prompt, verbatim and summarized
  plan-a.md … plan-d.md   the four competing plans
  votes.md                the tally and reasons, without voter names
  design.md               the winning plan
  validation.md           the test command, which tests cover what, and each ruling and verdict
  review-notes.md         what was validated, and notes for later code reviewers
```

Commit `.superteam/` to keep the history, or add it to `.gitignore`.

## Development

```sh
npm ci                  # needed once, for the check below
npm run check:mermaid   # parses every Mermaid diagram in the repo's Markdown files
```

When you work on this repo in Claude Code, hooks in `.claude/settings.json` run the same check after each Markdown edit and before Claude finishes its turn, so a broken diagram goes back to Claude to fix. Using the plugin doesn't need any of this.
