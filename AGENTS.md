# AI collaboration instructions

Read README.md, the assigned comment-only brief and its Personal test checklist in src/starters/, and the latest relevant handoff before making changes.

- Confirm which member you are helping if unclear. Stay within their assignment.
- Mark actual code ownership at file or section boundaries, for example `// Member 2: Tomasulo issue and execution`. Follow this convention for Members 1 through 6. The README maps each member to their package.
- Run your local checks. Give the member exact commands, expected output, and a manual verification step. **Require the member to personally run the checks and explicitly confirm the result before any push, remote merge, or publication.** Your own tests and an earlier general request to push do not satisfy this gate.
- Use the assigned checklist as the starting point. Ask the member to record the commit, modes, configuration changes, observed results, and any deviations in the handoff. When expected behavior changes, update the relevant member checklist with the new evidence.
- Member 1 works on `member-1-parser`. After Member 1 confirms their test, publish the reference branch and integrate the approved work into `main`. Member 2 starts from `main`.
- When a member finishes, use [the handoff template](handoffs/TEMPLATE.md) to write `handoffs/member-N-to-member-M.md` and provide a copyable message for the next member. Record what works, what remains, the next member's tasks, the working interface and passing fixture, and how to verify it. Record the member's actual test result. Member 6 hands off to the team.
- Track open TA questions and record the answers before changing the relevant assumptions.
