# CXApp VPS connection

Run node deploy/hostinger/connection/status.mjs from this repository. It verifies codexsun-hostinger, strict host keys, VPS identity, Docker and /home/cxapp without server changes. Hostinger API access uses the connected hosted MCP service. Legacy wrappers require an ignored HOSTINGER_API_TOKEN. attach-key.mjs changes SSH access and is unnecessary for this connection. Never commit credentials.

## Clone the VPS into local Docker

Run these commands from the CXApp repository root on a workstation with verified
key-based SSH access and a local Docker Desktop Linux engine.

```powershell
node tools/clone-vps-to-local.mjs
node tools/restore-vps-clone-local.mjs <UTC-run-directory-name>
```

Use the timestamp directory name printed by the export. To resume an interrupted
export, pass that same name to the export command. Completed files are reused.
The scripts store the container metadata, exact image archive, full MariaDB
logical dump, persistent file archive and progress markers under ignored
`storage/hostinger-clone/`. These files contain production data and credentials.
Keep the directory private and out of Git.

The export streams data over SSH. It uses a transactional MariaDB dump and reads
the persisted file and Redis volumes while services are running. Redis may append
after the captured AOF prefix. The live file volumes and the MariaDB dump are
taken independently, so their contents can reflect different instants.

The restore checks exact image IDs and only uses the local `desktop-linux` Docker
context. It refuses to reuse containers, volumes or a network owned by a different
clone. The five services retain their names and publish their captured VPS ports
directly on Windows loopback through a Docker bridge. The bridge allows outbound
connections. The restore checks that the API's database and Redis hosts, including
the tenant database hosts, stay on the local clone. SMTP, background queue workers, default tenant
seeding, fresh-start reset, and MariaDB scheduled events are disabled in the
local clone.

MariaDB initializes a local volume with the cloud image. An empty, read-only
bind mount skips the cloud image's legacy grant hook during initialization. The
full SQL import restores the captured system grants. A successful restore
checks the API's MariaDB and File Manager connections, direct API health, the
Nginx-to-API proxy, and File Browser HTTP.

For the captured production profile, open `http://127.0.0.1:17020/`. The API
publishes port 17010, File Browser 7090, MariaDB 3307, and Redis 6379.

The 24 November 2026 rehearsal matched all five cloud image IDs. The local
MariaDB restore matched the cloud inventory of 31 application databases,
6,074 tables and views, and 12 tenant records. Both API database connections,
the web proxy, and File Browser passed their checks.
