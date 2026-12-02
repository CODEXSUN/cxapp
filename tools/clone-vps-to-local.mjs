import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { access, mkdir, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";

const alias = "codexsun-hostinger";
const ssh = [
  "-o",
  "BatchMode=yes",
  "-o",
  "StrictHostKeyChecking=yes",
  "-o",
  "ConnectTimeout=10",
  alias
];
const services = ["cxapp-mariadb", "cxapp-redis", "cxapp-media", "cxapp-api", "cxapp-web"];
const base = resolve("storage", "hostinger-clone");
const run = process.argv[2] ?? new Date().toISOString().replace(/[:.]/g, "-");
if (!/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/u.test(run)) {
  throw new Error("Expected a clone run directory name in UTC timestamp format.");
}
const output = join(base, run);
const identity = execFileSync("ssh", [...ssh, "hostname -s"], { encoding: "utf8" }).trim();
if (identity !== "srv914719") throw new Error("Unexpected SSH host identity.");
await mkdir(output, { recursive: true, mode: 0o700 });
if (process.platform === "win32") {
  const user = execFileSync("whoami", ["/user", "/fo", "csv", "/nh"], { encoding: "utf8" });
  const sid = user.match(/S-1-[\d-]+/u)?.[0];
  if (!sid) throw new Error("Could not determine the current Windows user SID.");
  execFileSync("icacls", [
    base,
    "/inheritance:r",
    "/grant:r",
    "*" + sid + ":(OI)(CI)F",
    "*S-1-5-18:(OI)(CI)F",
    "*S-1-5-32-544:(OI)(CI)F"
  ]);
}

async function capture(name, command) {
  const destination = join(output, name);
  if (
    await access(destination).then(
      () => true,
      () => false
    )
  )
    return;
  const partial = destination + "." + randomUUID() + ".partial";
  const child = spawn("ssh", [...ssh, "bash -se"], { stdio: ["pipe", "pipe", "inherit"] });
  const done = new Promise((ok, fail) => {
    child.once("error", fail);
    child.once("exit", (code) =>
      code === 0 ? ok() : fail(new Error(name + " export failed: " + code))
    );
  });
  child.stdin.end("set -o pipefail\n" + command + "\n");
  await Promise.all([
    done,
    pipeline(child.stdout, createWriteStream(partial, { mode: 0o600, flags: "wx" }))
  ]);
  await rename(partial, destination);
  console.log("Captured " + name);
}

console.log("Private clone export directory: " + output);
await capture("containers.json", "docker inspect " + services.join(" "));
const commands = {
  "images.tar.gz":
    'docker image save $(docker inspect -f "{{.Config.Image}}" ' +
    services.join(" ") +
    ") | gzip -1",
  "mariadb.sql.gz": `docker exec cxapp-mariadb sh -ec 'export MYSQL_PWD="$MARIADB_ROOT_PASSWORD"; exec mariadb-dump --no-defaults --user=root --all-databases --single-transaction --quick --skip-lock-tables --routines --events --triggers --hex-blob' | gzip -1`,
  "volumes.tar.gz": `mapfile -t volumes < <(docker inspect -f '{{range .Mounts}}{{if eq .Type "volume"}}{{println .Name}}{{end}}{{end}}' cxapp-api cxapp-media cxapp-redis cxapp-mariadb | sort -u | grep -v -e '^$' -e '^cxapp-mariadb-data$')
root=$(docker info --format '{{.DockerRootDir}}')/volumes
[[ \${#volumes[@]} -gt 0 ]]
for name in "\${volumes[@]}"; do [[ "$name" =~ ^[A-Za-z0-9][A-Za-z0-9_.-]*$ && -d "$root/$name/_data" ]]; done
cd "$root"
paths=()
for name in "\${volumes[@]}"; do paths+=("$name/_data"); done
python3 -c '
import re, subprocess, sys
p = subprocess.run(["tar", "-cf", "-", "--", *sys.argv[1:]], stderr=subprocess.PIPE)
warnings = p.stderr.decode(errors="replace").splitlines()
if p.returncode == 1 and warnings and all(
    re.fullmatch(r"tar: cxapp-redis-data/_data/appendonlydir/[^/]+[.]incr[.]aof: file changed as we read it", line)
    for line in warnings
):
    print("Redis appended during the snapshot; the clone contains the captured AOF prefix.", file=sys.stderr)
else:
    if p.stderr:
        sys.stderr.buffer.write(p.stderr)
    sys.exit(p.returncode)
' "\${paths[@]}" | gzip -1`
};
const requested = process.argv.slice(3);
const files = requested.length ? requested : Object.keys(commands);
if (files.some((name) => !Object.hasOwn(commands, name)))
  throw new Error("Unknown export component.");
const results = await Promise.allSettled(files.map((name) => capture(name, commands[name])));
for (const result of results)
  if (result.status === "rejected") console.error(result.reason.message);
if (results.some((result) => result.status === "rejected")) process.exitCode = 1;
else if (
  (
    await Promise.all(
      Object.keys(commands).map((name) =>
        access(join(output, name)).then(
          () => true,
          () => false
        )
      )
    )
  ).every(Boolean)
) {
  await writeFile(join(output, "export-complete"), identity + "\n", { mode: 0o600 });
}
