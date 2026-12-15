# Contributing to DeLive

Thanks for helping improve DeLive.

## Development setup

```bash
git clone https://github.com/XimilalaXiang/DeLive.git
cd DeLive
npm run install:all
npm run dev
```

## Quality gates

Before opening a PR, run:

```bash
npm run check          # lint + frontend tests + build + IPC sender check
npm run audit:prod     # production dependency audit (high/critical threshold)
```

For reducer/caption work, run `cd frontend && npm run bench`.

## Adding an ASR Provider

1. Implement the provider in `frontend/src/providers/implementations/`.
2. Declare `info` capabilities/transport/workloads in the provider class.
3. Register it in `frontend/src/providers/registry.ts`.
4. Add provider config metadata/tests and, for direct network calls, use `fetchWithTimeout`.
5. Add a contract test using mocked WS/fetch fixtures.
6. Update README/docs provider counts and run `npm run check`.

## Commit style

Use concise conventional commits, e.g. `fix: ...`, `feat: ...`, `perf: ...`, `chore: ...`.

## Security

Please do not open public issues for vulnerabilities. See [SECURITY.md](SECURITY.md).
