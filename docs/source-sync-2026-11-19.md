# Source synchronization — 2026-11-19

Target version: 1.0.82. This is source publication and checkout consolidation, not a deployment.

Both canonical checkouts started at 85c3ad2 (1.0.79). The running API and web use 1.0.82 images from dc73dda; origin/main additionally includes a7f221d documentation. Pending local work is merged with that source without changing the version.

Recovery copies: local E:/Workspace/backups/cxapp-sync-20261119 (binary patch, MCP files and retained Git stash); VPS /var/backups/cxapp/source-sync-20261119 (canonical-before.tar.gz, releases.tar.gz, checksums, protected container inventory and live deployment configuration). Archives contain private operational information and must remain outside Git.

Server-only PostgreSQL operational files remain in place and excluded locally from Git. In particular, the bound PostgreSQL password file must keep its path and inode. The existing Dockerfile change is already included upstream.

The active release deployment environment is retained under the canonical .container/deploy.env after consolidation; the previous canonical environment is preserved in recovery storage. Running containers have no mounts under cxapp-releases. Their historical Compose label paths cannot be changed without recreation and are intentionally retained. Future maintenance must explicitly use /home/cxapp/.container/billing/docker-compose.yml and /home/cxapp/.container/deploy.env, with project cxapp-billing.

No database commands or container lifecycle operations are authorized or performed. Verify container identities, image identities, start times, mounts and PostgreSQL secret identity before and after removing the archived source directories.

## Verification results

- Backup regression suite: 8 passed, 1 opt-in database-writing round-trip test skipped.
- MCP connector tests: 2 passed; authenticated MCP verification passed.
- Mail API typecheck, including framework build: passed.
- Dependency lock regenerated without install scripts; npm reports 11 dependency advisories (1 low, 3 moderate, 7 high). These were not automatically remediated in this source-only sync.
- Protected archives passed SHA-256 checks and release archive enumeration. /home/cxapp-releases was removed after checking all containers for mounts into it and system service/cron/nginx references.
- All container IDs, image IDs, running states, start times and normalized mounts matched the pre-sync inventory. PostgreSQL password file inode and size matched.
- Server-only PostgreSQL setup files and private runtime files remain in /home/cxapp; their local Git exclusions and recovery archives preserve them without publishing secrets.
- Active release deployment settings were copied into the canonical ignored deploy.env, preserving canonical-only keys; both previous settings are recoverable from protected backup.
