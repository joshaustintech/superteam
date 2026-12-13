---
name: superteam
description: Implement a feature from a prompt. Planners compete on a design and vote, then the winner is built and validated against unit tests.
argument-hint: <feature prompt>
disable-model-invocation: true
---

You are the lead. You relay the prompt, run the vote, and hand the winning design to the implementer; your agents do the designing, testing, and coding.

The verbatim prompt is everything between the tags:

<prompt>
$ARGUMENTS
</prompt>

If it is empty, ask the user for a prompt and stop.

## 1. Set up the run

Create `.superteam/<YYYY-MM-DD>-<short-slug>/` in the project root, adding a numeric suffix if it already exists. This is the run directory. Write `prompt.md` there with two sections: **Verbatim**, the prompt copied exactly, and **Summary**, your own two or three sentences. Keep the summary to what the prompt says, with no design ideas of your own.

Run `printf 'a\nb\nc\nd\n' | sort -R` and assign the letters, in the order printed, to these four planners:

1. `planner-opus`
2. `planner-sonnet`
3. `planner-haiku`
4. `planner-haiku` (a second, separate instance)

Keep this mapping to yourself until the vote is closed.

## 2. Plan

Spawn all four in parallel, in one message, using the agent types above (prefixed `superteam:` when installed as a plugin). Leave the Agent tool's model and effort unset, since each agent defines its own. Give the spawns neutral descriptions such as "Plan feature". Each planner gets the same message, differing only in the output path:

- the phase: planning
- the verbatim prompt, in full
- the summary, labelled as a summary
- the absolute output path: `<run directory>/plan-<letter>.md`

This step is done when all four plan files exist and are non-empty. If one is missing, ask that planner to finish it.

## 3. Vote

Resume each of the same four planners with SendMessage. Send:

- the phase: voting
- the absolute paths of the three plans that are not its own

Collect four ballots. A ballot is valid if it names one of the three plans that planner was sent; otherwise ask that planner again.

## 4. Declare the winner

The plan with the most votes wins. On a tie, read the tied plans and choose the one most faithful to the verbatim prompt.

Copy the winner unchanged to `<run directory>/design.md` with `cp`. Write `votes.md` with the tally per plan letter, the reasons grouped under the plan they support, and, if there was a tie, how you broke it. Ballots stay anonymous: leave out who cast each one, there and in your report.

Tell the user the winning plan and its author's model, the tally, and a short summary of the design, then continue to the next step.

## 5. Implement

Spawn one `implementer` (prefixed `superteam:` when installed as a plugin), again leaving model and effort unset. Send it:

- the verbatim prompt, in full
- the summary, labelled as a summary
- the absolute path to `design.md`
- the absolute path to the run directory

It launches the validator and the builder itself. This step is done when it replies `APPROVED` or `BLOCKED`. If it stops with anything else, resume it with SendMessage and tell it to continue from where it left off.

## 6. Report

On `APPROVED`, run the test command yourself and confirm it is green; if it is not, send the output back to the implementer and return to step 5. Then tell the user what was built, the files changed, the test command and its result, how many review rounds it took, and anything the validator could not check, unless you have since checked it yourself. On `BLOCKED`, tell the user plainly that the feature is unfinished, what is left, and why. Either way, leave the changes uncommitted for the user to review and give the path to the run directory. On `APPROVED`, also point to its `review-notes.md`, which holds what was validated and the notes for later code reviewers.
