# Notes for Claude

## Commits and pull requests

- Commit as the repository owner: the name `AnIdiotMods` and the same email as the repository's
  first commit. Set this before the first commit of a session:

  ```bash
  git config user.name AnIdiotMods
  git config user.email "$(git log --reverse --format=%ae | head -1)"
  ```

- Do not add `Co-Authored-By`, `Claude-Session` or any other Claude or AI attribution lines to
  commit messages, and no "Generated with Claude Code" line in pull request descriptions. This
  applies to every branch, including `builds`.
