# Repository instructions

## Branch naming

Name branches with one of these prefixes, followed by a short descriptive slug:

- `feature/` for new functionality or design work
- `bugfix/` for fixes to existing behavior
- `hotfix/` for urgent production fixes

Use the same name locally and on the remote. Do not use a `codex/` prefix.

## Security audit before Git writes

Before committing or pushing any change, audit the current changes with
[@Codex Security](plugin://codex-security@openai-curated-remote). Review the
findings, resolve reportable issues, and audit the resulting changes again
before proceeding. If the audit cannot complete, do not commit or push; report
what blocked it.
