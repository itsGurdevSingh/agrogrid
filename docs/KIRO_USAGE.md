# How Kiro was used

Notes for the Devpost write-up.

## Kiro apps

- Kiro CLI: all coding sessions in this repo ran in the Kiro CLI (Windows, PowerShell). The agent read the repo, wrote code, ran the type checker, linter, tests and builds, and drove a headless browser to check the screens.
- Only the Kiro CLI was used, not the IDE, Web or Crew. The project was built in about 2-3 days, after we found the real problem late in the hackathon.

## Spec-driven development

Three specs in `.kiro/specs`:

- `agrogrid-mvp`: the original requirements, design and a long task list for the feeder and shift tracker.
- `figma-mono-redesign`: requirements, design and tasks for rebuilding the farmer UI from a Figma file, screen by screen.
- `operator-staff`: the locked decisions for the operator and lineman side (roles, permits, balance, capacity, draft and publish).

What it changed: every round started by writing the rule down (for example "balance entries expire after 24 hours, the operator decides compensation"), then building and testing against it. When the owner changed a rule (no main feeder, faults are labelled Fault, operators publish a draft), the spec and steering changed first. This kept later screens consistent with earlier ones.

## Steering

`.kiro/steering` holds `product.md` (domain rules: feeders, blocks, outages, faults, language, staff roles), `tech.md` (stack, monochrome design tokens, accessibility and overflow rules, pure-function rule for scheduling), `git.md` (Conventional Commits, always stage `.kiro`) and `freeze.md` (what may change after the feature freeze). The biggest effect came from `tech.md`: the token rule and the pure-function rule were enforced by tests (a token hygiene test fails on hardcoded colors and gradients).

## Hooks

`.kiro/hooks`: a git checkpoint hook (commits after each finished spec task) and a typecheck-on-save hook (runs the TypeScript compiler on every `.ts`/`.tsx` save). Both are shell commands with no model calls, so they are fast and free.

## MCP

The Figma MCP server was used to read the design file (frames, tokens, fonts, icons) and rebuild the farmer UI against it. This replaced screenshots and manual copying of values. The Playwright MCP server recorded the demo video against the live site, with cursor, action callouts and chapter cards.

## Property-based testing

`fast-check` is used for the core logic: time intervals, supply edits, permit state machine, balance ledger, registry, capacity trimming and the operator draft. Properties include "after trimming, the load never passes capacity", "suggested transfers never exceed what is owed or held", and "applying a draft never changes the published state". There are 142 tests in total.

## Custom agents and powers

None. We used the default Kiro CLI agent with specs, steering, hooks and MCP servers.

## What we would do next

The MongoDB backend is done (Next.js route handlers on Vercel, MongoDB Atlas). Next: real authentication instead of demo PINs, SMS or WhatsApp alerts for farmers without the app, and letting the operator edit the block template itself.
