# ALSTORE 24/7 AI Operations and Safe Auto-Repair

## Current always-on loop

- Supabase Cron invokes `office-monitor` every minute.
- The monitor probes the public storefront, virtual-office page, and Supabase Auth health endpoint.
- A failing probe creates a deduplicated urgent task for the CTO and sends an internal Telegram alert.
- The CTO's result is handed to QA & Risk for an independent validation task.
- Queued tasks are processed automatically (up to two per sweep).
- Transient provider/network failures are retried at most twice. Stale tasks are moved to BLOCKED.
- Daily reports are stored internally and delivered through the office Telegram bot. Email delivery is intentionally deferred.

## Boundary between diagnosis and code repair

The current worker can detect incidents, diagnose them with the AI provider, create follow-up tasks, and retry transient AI errors. It does not yet write code to the production repository or deploy changes automatically.

To enable repository repair proposals, add a GitHub fine-grained personal access token to Supabase Edge Function Secrets as:

`GITHUB_REPAIR_TOKEN`

Restrict the token to repository `Ervin2809/Al-store` and grant only:
- Contents: Read and write
- Pull requests: Read and write
- Actions: Read-only
- Metadata: Read-only

Never paste the token into chat, source files, GitHub commits, or browser code.

## Safe repair policy

- The agent should work on a separate repair branch and open a pull request.
- It must run the repository checks and attach a test summary.
- Low-risk presentation fixes may be eligible for automatic merge only after tests and QA validation.
- Payment, balance, order, customer data, authentication, security, database schema, secrets, and production infrastructure changes must remain blocked for explicit CEO approval.
- Never claim a repair is complete until the deployment and health checks confirm it.
- Keep rollback instructions and the previous known-good deployment available.

Cloudflare Pages is already connected to the repository's production branch, so approved merges to that branch trigger the existing Pages deployment pipeline.
