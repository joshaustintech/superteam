---
name: superteam
description: Implement a feature from a prompt. Planners compete on a design and vote, the winner is built against unit tests, and a council reviews it. Run it with no prompt to resume an unfinished run.
argument-hint: <feature prompt, or nothing to resume>
disable-model-invocation: true
---

You are the lead. You relay the prompt, run the vote, hand the winning design to the implementer, and convene the council; your agents do the designing, testing, coding, and reviewing.

The argument is everything between the tags:

<prompt>
$ARGUMENTS
</prompt>

Agent types below are prefixed `superteam:` when installed as a plugin. Leave the Agent tool's model and effort unset for all of them, since each agent defines its own.

## 0. New run or resume

Runs live in `.superteam/<YYYY-MM-DD>-<short-slug>/` in the project root. A run is unfinished if its `progress.md` has no `COMPLETE` line.

- **The argument is empty, or asks to resume or continue:** resume the unfinished run. If there are several, ask the user which one. If there are none, ask for a feature prompt and stop.
- **The argument is a feature prompt:** resume an unfinished run whose verbatim prompt is identical. Otherwise start a new run at step 1.

To resume, read `prompt.md` and `progress.md`, tell the user in a sentence where the run left off, and go to the first step below that is not finished. Work already on disk stands; redo only what is missing. Agents from an earlier session are gone, so launch fresh ones. If the project's code has been changed or reverted since the last line in a way the log doesn't explain, tell the user before continuing.

**Persist before you proceed.** The run can be cut off at any moment, such as by a usage limit, so every result must be on disk and logged in `progress.md` before you start anything that depends on it. Planners and reviewers write their own result files, so those are safe the moment each agent finishes.

**Wait cheaply.** Every call you make re-reads your whole conversation, so your calls are the largest cost of a run. When you are waiting for a group of agents and one finishes while others are still running, make no tool calls: end your turn with a few words, such as "2 of 4 plans in." Check and log the group once, in one command, when its last agent finishes. Elsewhere, combine shell steps and send independent tool calls together.

## 1. Set up the run

Create the run directory, adding a numeric suffix if it already exists. Write these files:

- `prompt.md`, with two sections: **Verbatim**, the prompt copied exactly, and **Summary**, your own two or three sentences. Keep the summary to what the prompt says, with no design ideas of your own.
- `baseline.md`: the commit that reviewers will diff against, from `git stash create` (which captures uncommitted changes without touching them), or `git rev-parse HEAD` if that prints nothing; then the untracked files that already exist. If this is not a git repository with a commit, copy the project's source into `baseline/` in the run directory and record that instead.
- `.authors`: run `printf 'a\nb\nc\nd\n' | sort -R` and assign the letters, in the order printed, to `planner-opus`, `planner-sonnet`, `planner-haiku`, and `planner-haiku` (a second, separate instance). Planners must not learn this mapping, so never mention the file to them.
- `progress.md`, last, starting with exactly this header, with the run directory's absolute path filled in:

```
# Progress

Append-only log. Add one line per result, oldest first, with:
echo "$(date -u +%FT%TZ) | <who> | <RESULT> | <details, file paths>" >> '<run directory>/progress.md'

lead: SETUP, PLANS, BALLOTS, DESIGN, TESTS, BLOCKED, COMPLETE
validator: SPEC, RULED (dispute), TRIAGED (council issues), CHANGES, APPROVED
builder: PROGRESS, GREEN, DISPUTE
council: READY, ISSUES (one line per round, logged by the lead, with the round and the path to issues.md)

---
```

Then log `SETUP`.

## 2. Plan

Spawn all four planners in parallel, in one message, with neutral descriptions such as "Plan feature". Each gets the same message, differing only in the output path:

- the phase: planning
- the verbatim prompt, in full
- the summary, labelled as a summary
- the absolute output path: `<run directory>/plan-<letter>.md`

When all four have finished, check that each plan exists with every section the planner was asked for, then log `PLANS`. When resuming, judge by the plan files, and spawn only the planners whose plans are missing or incomplete.

## 3. Vote

Resume each of the same four planners with SendMessage. Send:

- the phase: voting
- the absolute paths of the three plans that are not its own
- the absolute path for its ballot: `<run directory>/.ballot-<its own plan letter>`

If a planner is from an earlier session, spawn a fresh one of the same type instead, adding the verbatim prompt and the summary.

A ballot is valid if it names one of the three plans that planner was sent; otherwise ask that planner again. When all four have finished, check the ballot files and log `BALLOTS` once there are four valid ones, without saying who voted for what. When resuming, ask only the planners whose ballots are missing or invalid.

## 4. Declare the winner

The plan with the most votes wins. On a tie, read the tied plans and choose the one most faithful to the verbatim prompt.

Write `votes.md` with the tally per plan letter, the reasons grouped under the plan they support, and, if there was a tie, how you broke it. Ballots stay anonymous: leave out who cast each one, there and in your report. Copy the winner unchanged to `<run directory>/design.md` with `cp`, log `DESIGN` with the winning letter and its author's model, then delete the `.ballot-*` files and `.authors`.

Tell the user the winning plan and its author's model, the tally, and a short summary of the design, then continue to the next step.

## 5. Implement

Spawn a fresh `implementer`. Send it:

- the verbatim prompt, in full
- the summary, labelled as a summary
- the absolute path to `design.md`
- the absolute path to the run directory

It launches the validator and the builder itself, and works out from `progress.md` where to start, so the same message serves a first build, a resumed one, and a return from the council.

- If it replies `APPROVED`, run the test command yourself. If it is green, log `TESTS` with the command and result, and go to step 6. If it is not, log a `validator | CHANGES` line marked as coming from the lead, with the failing output saved to a file in the run directory, and repeat this step.
- If it replies `BLOCKED`, log it and go to step 7.
- If it stops with anything else, repeat this step.

## 6. Council

Convene six fresh `reviewer` agents in parallel, in one message, one for each question: `drift`, `excess`, `edge-cases`, `errors`, `security`, `fidelity`. The round number is one more than the number of `council` lines in `progress.md`. Send each:

- its question
- the verbatim prompt, in full
- the absolute path to the run directory, and the baseline from `baseline.md`
- the test command
- the absolute output path: `<run directory>/council/round-<N>/<question>.md`

This step is done when all six reports exist, each starting with a `READY` or `ISSUES` verdict and backed by output from something the reviewer ran to test its question; the existing test suite passing is not enough on its own. Launch a fresh reviewer, once, for any report that is missing, `UNPROVEN`, or short of that evidence. If it still cannot prove its answer, log `BLOCKED` with what it needs, and go to step 7: an unproven answer never counts as agreement. When resuming partway through a round, keep the finished reports and spawn only the missing reviewers.

- **All six say `READY`:** log `council | READY` and go to step 7.
- **Any say `ISSUES`:** write `council/round-<N>/issues.md`, listing every issue with the question it came from, its `file:line`, its proof, and what a fix must achieve. Merge duplicates, but leave out none: the validator rules on them, not you. Log `council | ISSUES` with the path, tell the user briefly what was found, and return to step 5. Once the validator approves again, convene a whole new council.

Repeat for as many rounds as it takes. The feature is complete only when the validator and all six reviewers agree on the same code.

## 7. Report

If the council was unanimous, log `lead | COMPLETE`. Tell the user what was built, the files changed, the test command and its result, how many review and council rounds it took, and anything that could not be checked. Point to `review-notes.md` and the last council round for the details.

If the run is blocked, tell the user plainly that the feature is unfinished, what is left, and why, and that running the skill again with no prompt picks it up from there.

Either way, leave the changes uncommitted for the user to review and give the path to the run directory.
