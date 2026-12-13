# superteam

Superteam is a Claude Code plugin. Give it a feature prompt, and a team of agents designs, builds, tests, and reviews the feature.

1. Four planners write competing designs and vote for the best one.
2. A validator writes unit tests. A builder writes code until the tests pass.
3. A council of six reviewers examines the result.

The feature is complete only when the validator and all six reviewers agree.

## Install

Clone the repository. Then add your clone as a marketplace and install the plugin:

```sh
git clone https://github.com/joshaustintech/superteam.git
claude plugin marketplace add ./superteam
claude plugin install superteam@superteam
```

To try the plugin for one session without installing it, start Claude Code in your project with this command:

```sh
claude --plugin-dir /path/to/superteam
```

## Use

Start a run with a feature prompt:

```
/superteam:superteam Add CSV export to the reports page
```

If the run stops early, resume it. Use the same command with no prompt:

```
/superteam:superteam
```

Superteam does not commit its changes. Review them, then commit them yourself.

**Watch the cost.** A run starts many agents, and the number of rounds has no limit. In one test, three council rounds on a change of about 11 lines cost about $6. That figure excludes planning.

## How it works

The main thread is the **lead**. It saves your prompt and writes a short summary. It gives both to the agents, but your exact words have final authority.

### 1. Choose a design

Each planner works alone and has its own priority.

```mermaid
flowchart TD
    user(["Your prompt"]) --> lead["Lead saves the prompt<br/>and writes a summary"]
    lead -->|"exact prompt + summary"| planning

    subgraph planning ["Four planners, each working alone"]
        opus["planner-opus<br/>fewest lines of code"]
        sonnet["planner-sonnet<br/>most readable code"]
        haiku1["planner-haiku, first<br/>no invalid states"]
        haiku2["planner-haiku, second<br/>no invalid states"]
    end

    planning --> plans[("Four plans, labeled a to d at random,<br/>with no author names")]
    plans --> vote["Each planner votes for one<br/>of the other three plans"]
    vote --> tally{"Is there a tie?"}
    tally -->|"no"| design[["design.md<br/>the winning plan, unchanged"]]
    tally -->|"yes"| tiebreak["Lead picks the tied plan<br/>most faithful to the prompt"]
    tiebreak --> design
    design --> next(["Build and validate"])
```

| Agent | Model | Effort | Count | Priority |
| --- | --- | --- | --- | --- |
| `planner-opus` | Opus | low | 1 | Use the fewest lines of code. |
| `planner-sonnet` | Sonnet | high | 1 | Write the most readable code. |
| `planner-haiku` | Haiku | extra high | 2 | Make invalid states impossible to represent, at any cost. |

The priorities apply to the plans, not to the votes. All planners vote by the same criteria: fidelity to the prompt, correctness, completeness, and no unnecessary complexity.

### 2. Build and validate

The **implementer** directs this stage. It carries every message between the validator and the builder, who never speak directly.

```mermaid
sequenceDiagram
    participant L as Lead
    participant I as implementer
    participant V as validator
    participant B as builder

    L->>I: exact prompt, summary, design
    alt first build
        I->>V: write the tests
        Note over V: writes unit tests that fail
        V-->>I: tests and test command
    else council found issues
        I->>V: rule on the issues
        Note over V: adds failing tests,<br/>or refutes with proof
        V-->>I: rulings
    end

    loop until the validator approves
        opt there is code to write
            I->>B: tests and validator's message
            Note over B: writes code until the tests pass
            B-->>I: GREEN, or DISPUTE
        end
        alt builder disputes a test
            I->>V: rule on the dispute
            V-->>I: ruling, and a corrected test if needed
        else tests pass
            I->>V: review the code
            alt blocking problem
                Note over V: adds or edits tests<br/>and confirms that they fail
                V-->>I: CHANGES, with message and failing tests
            else no blocking problem
                Note over V: writes review-notes.md
                V-->>I: APPROVED
            end
        end
    end

    I-->>L: APPROVED
    Note over L: runs the tests again
```

| Agent | Model | Effort | Task |
| --- | --- | --- | --- |
| `implementer` | Haiku | medium | Starts the other two agents and carries their messages. |
| `validator` | Opus | low | Writes the tests, rules on disputes, and approves the code. |
| `builder` | Sonnet | high | Writes the code. |

The implementer stays active until the validator approves. The validator and the builder do not. Each request to them starts a new agent, which does one task, replies, and stops.

The validator blocks obvious problems, such as a missing requirement or a wrong result. It can return the work as many times as necessary. It records minor points for the council and does not block them.

### 3. Review by council

The lead starts six reviewers at the same time. Each one answers one question.

```mermaid
flowchart TD
    approved(["Validator approved"]) --> tests{"Lead runs the tests.<br/>Do they pass?"}
    tests -->|"yes"| council
    tests -->|"no"| impl["New implementer"]

    subgraph council ["Council: six new reviewers, one question each"]
        drift["drift"]
        excess["excess"]
        edge["edge-cases"]
        errors["errors"]
        security["security"]
        fidelity["fidelity"]
    end

    council --> proof{"Did every reviewer<br/>prove its answer?"}
    proof -->|"no, after one retry"| blocked(["Run stops as BLOCKED.<br/>You can resume it."])
    proof -->|"yes"| verdict{"Do all six<br/>say READY?"}
    verdict -->|"yes"| done(["Feature complete"])
    verdict -->|"no"| issues[("issues.md<br/>every proven issue")]
    issues --> impl
    impl --> build["Build and validate again"]
    build --> approved
```

All six are the same agent, `reviewer`, which runs on Opus at low effort.

| Question | What the reviewer looks for |
| --- | --- |
| `drift` | Code that should not have changed, and changes that cause unintended harm. |
| `excess` | Unnecessary or verbose code that can be shorter without allowing invalid states. |
| `edge-cases` | Edge cases that the code handles incorrectly. |
| `errors` | Errors and exceptions that the code handles incorrectly. |
| `security` | Security flaws. |
| `fidelity` | Clear deviations from your prompt. |

Each reviewer must prove its answer. It runs a script, a test, or an analysis tool that your project already has. An issue without proof is only a note. A reviewer that cannot run any proof does not count as agreeing.

If any reviewer proves an issue, the whole list returns to stage 2. The validator rules on each issue. When it approves the code again, six new reviewers start from the beginning.

## Resume a run

Superteam saves each result before it starts the next step. If a usage limit or a crash stops the run, you lose only the step in progress.

To resume, run the skill with no prompt, or with the identical prompt. Superteam reads `progress.md`, tells you where the run stopped, and continues from there.

A run also stops, as `BLOCKED`, when an agent cannot do its job. A missing permission is one example. Superteam tells you what is wrong. Correct the problem, then resume.

## Files

Superteam saves each run in your project:

```
.superteam/<date>-<name>/
  progress.md             log of every result; superteam resumes from this file
  prompt.md               your exact prompt, and the summary
  baseline.md             the starting point of the code, for comparison
  plan-a.md … plan-d.md   the four plans
  votes.md                the vote count and reasons, without voter names
  design.md               the winning plan
  validation.md           the test command, test coverage, rulings, and verdicts
  builder-report.md       the latest report from the builder
  review-notes.md         what the validator confirmed, and its notes for the council
  council/round-1/ …      reports, proof scripts, and the list of issues, if any
```

Keep this folder until the run is complete. Superteam cannot resume without it. Then commit the folder to keep the history, or add `.superteam/` to `.gitignore`.

## Develop

To change superteam itself, install the development tools once. Then check the diagrams after you edit them:

```sh
npm ci
npm run check:mermaid
```

The check finds syntax errors in every Mermaid diagram in the repository's Markdown files. In Claude Code, hooks run it after each Markdown edit and at the end of each turn. If a diagram is broken, Claude receives the error and can correct it.

You do not need these tools to use the plugin.
