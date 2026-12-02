---
inclusion: always
---

# AgroGrid: Git Conventions

## Commit messages
- Use Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`. An optional scope is allowed, for example `chore(spec):`.
- Keep the whole subject line under 60 characters.
- Write the subject in the imperative mood ("add bell toggle", not "added" or "adds").

## What to stage
- Always stage `.kiro/` updates (specs, steering, hooks) together with the code changes they relate to.
- Never commit `.env` files or other secrets. `.env*` is listed in `.gitignore`. Do not force-add them.