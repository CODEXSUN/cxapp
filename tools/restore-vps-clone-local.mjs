import { execFileSync, spawn } from "node:child_process";
import { createReadStream, existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { setTimeout as delay } from "node:timers/promises";
import { createGunzip } from "node:zlib";

const run = process.argv[2] ?? "";
if (!/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/u.test(run)) {
  throw new Error("Supply the UTC timestamp directory printed by the export.");
}
const source = resolve("storage", "hostinger-clone", run);
const label = "com.codexsun.local-clone=" + run;
const names = ["cxapp-mariadb", "cxapp-redis", "cxapp-media", "cxapp-api", "cxapp-web"];
const network = "cxapp-network";
const dbVolume = "cxapp-mariadb-data";
const completed = (name) => existsSync(join(source, name + ".complete"));
const mark = (name) => writeFile(join(source, name + ".complete"), run + "\n", { mode: 0o600 });

function docker(args) {
  return execFileSync("docker", ["--context", "desktop-linux", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 16 * 1024 * 1024
  }).trim();
}

function list(args) {
  return docker(args).split(/\r?\n/u).filter(Boolean);
}

if (
  docker(["context", "inspect", "desktop-linux", "--format", "{{.Endpoints.docker.Host}}"]) !==
  "npipe:////./pipe/dockerDesktopLinuxEngine"
) {
  throw new Error("Expected the local Windows Docker Desktop Linux socket.");
}

if ((await readFile(join(source, "export-complete"), "utf8")).trim() !== "srv914719") {
  throw new Error("The VPS export is incomplete or came from another host.");
}
const exported = JSON.parse(await readFile(join(source, "containers.json"), "utf8"));
const containers = names.map((name) => {
  const item = exported.find((entry) => entry.Name === "/" + name);
  if (
    !item ||
    !/^sha256:[0-9a-f]{64}$/u.test(item.Image) ||
    !Object.hasOwn(item.NetworkSettings.Networks, network)
  ) {
    throw new Error("Missing or invalid container metadata: " + name);
  }
  return item;
});
const volumes = [
  ...new Set(
    containers.flatMap((item) =>
      item.Mounts.map((mount) => {
        if (mount.Type !== "volume" || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/u.test(mount.Name)) {
          throw new Error("Unsupported source mount: " + item.Name);
        }
        return mount.Name;
      })
    )
  )
];
const webPort = containers[4].HostConfig.PortBindings?.["80/tcp"]?.[0]?.HostPort;
if (!/^\d{1,5}$/u.test(webPort ?? "") || Number(webPort) < 1 || Number(webPort) > 65535) {
  throw new Error("Missing valid web port in snapshot.");
}

function has(args, name) {
  return list(args).includes(name);
}

function validateExisting(kind, name) {
  const format =
    kind === "container"
      ? '{{index .Config.Labels "com.codexsun.local-clone"}}'
      : '{{index .Labels "com.codexsun.local-clone"}}';
  if (docker([kind, "inspect", "--format", format, name]) !== run) {
    throw new Error("Existing local resource is outside this clone: " + name);
  }
}

const containerList = ["ps", "-a", "--format", "{{.Names}}"];
const volumeList = ["volume", "ls", "--format", "{{.Name}}"];
const networkList = ["network", "ls", "--format", "{{.Name}}"];
for (const name of names) if (has(containerList, name)) validateExisting("container", name);
for (const name of volumes) if (has(volumeList, name)) validateExisting("volume", name);
if (has(networkList, network)) validateExisting("network", network);

if (!completed("images")) {
  const localTags = new Set(list(["image", "ls", "--format", "{{.Repository}}:{{.Tag}}"]));
  for (const item of containers) {
    if (
      localTags.has(item.Config.Image) &&
      docker(["image", "inspect", "--format", "{{.Id}}", item.Config.Image]) !== item.Image
    ) {
      throw new Error("Refusing to replace a different local image tagged " + item.Config.Image);
    }
  }
  console.log("Loading the five captured images");
  docker(["image", "load", "--quiet", "--input", join(source, "images.tar.gz")]);
  await mark("images");
}
for (const item of containers) {
  if (docker(["image", "inspect", "--format", "{{.Id}}", item.Config.Image]) !== item.Image) {
    throw new Error("Image does not match the VPS: " + item.Config.Image);
  }
}
if (!has(networkList, network)) {
  docker([
    "network",
    "create",
    "--driver",
    "bridge",
    "--opt",
    "com.docker.network.bridge.host_binding_ipv4=127.0.0.1",
    "--label",
    label,
    network
  ]);
}
if (
  docker(["network", "inspect", "--format", "{{.Driver}} {{.Internal}}", network]) !==
  "bridge false"
) {
  throw new Error("Direct port publishing requires a non-internal bridge for the local clone.");
}

for (const volume of volumes) {
  if (!has(volumeList, volume)) {
    if (completed(volume === dbVolume ? "database" : volume)) {
      throw new Error("A previously restored volume is missing: " + volume);
    }
    docker(["volume", "create", "--label", label, volume]);
  }
  if (volume === dbVolume || completed(volume)) continue;
  console.log("Restoring volume " + volume);
  docker([
    "run",
    "--rm",
    "--network",
    "none",
    "--entrypoint",
    "sh",
    "--mount",
    "type=bind,source=" + source + ",target=/snapshot,readonly",
    "--mount",
    "type=volume,source=" + volume + ",target=/restore",
    containers[0].Config.Image,
    "-ec",
    'work=$(mktemp -d); tar -xzf /snapshot/volumes.tar.gz --strip-components=1 -C "$work" -- "$1/_data"; cp -a -- "$work/_data/." /restore/',
    "restore",
    volume
  ]);
  await mark(volume);
}

async function start(item) {
  const name = item.Name.slice(1);
  const aliases = item.NetworkSettings.Networks[network].Aliases ?? [];
  if (aliases.some((value) => !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/u.test(value))) {
    throw new Error("Unsupported Docker alias in " + name);
  }
  const aliasArgs = aliases.flatMap((value) => ["--alias", value]);
  if (!has(containerList, name)) {
    const env = new Map(
      item.Config.Env.map((line) => {
        const separator = line.indexOf("=");
        return [line.slice(0, separator), line.slice(separator + 1)];
      })
    );
    if (name === "cxapp-api") {
      if (
        env.get("DB_HOST") !== "cxapp-mariadb" ||
        env.get("FILE_MANAGER_DB_HOST") !== "cxapp-mariadb" ||
        !["cxapp-redis", "redis"].includes(new URL(env.get("CXAPP_REDIS_URL")).hostname)
      ) {
        throw new Error("Refusing API startup with non-local database or Redis routing.");
      }
      for (const [key, value] of Object.entries({
        CXAPP_DB_FRESH_ON_START: "0",
        CXAPP_DEV_SKIP_DB: "1",
        ENABLE_DEFAULT_TENANT_SEED: "0",
        CXAPP_QUEUE_WORKER_ENABLED: "0",
        MAIL_ENABLED: "0",
        DEV_AUTO_TENANT_LOGIN: "0",
        PLATFORM_WEB_ORIGIN: "http://127.0.0.1:" + webPort
      }))
        env.set(key, value);
    }
    const envFile = join(source, name + ".env");
    const lines = [...env].map(([key, value]) => {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/u.test(key) || /[\r\n]/u.test(value)) {
        throw new Error("Unsupported environment format in " + name);
      }
      return key + "=" + value;
    });
    await writeFile(envFile, lines.join("\n") + "\n", { mode: 0o600 });
    const args = [
      "create",
      "--name",
      name,
      "--label",
      label,
      "--network",
      network,
      "--env-file",
      envFile
    ];
    args.push(...aliases.flatMap((value) => ["--network-alias", value]));
    if (name === "cxapp-mariadb") {
      const emptyInit = join(source, "empty-mariadb-init");
      await mkdir(emptyInit, { recursive: true, mode: 0o700 });
      args.push(
        "--mount",
        "type=bind,source=" + emptyInit + ",target=/docker-entrypoint-initdb.d,readonly"
      );
    }
    if (item.Config.User) args.push("--user", item.Config.User);
    if (item.Config.WorkingDir) args.push("--workdir", item.Config.WorkingDir);
    for (const mount of item.Mounts)
      args.push(
        "--mount",
        "type=volume,source=" +
          mount.Name +
          ",target=" +
          mount.Destination +
          (mount.RW ? "" : ",readonly")
      );
    for (const [port, bindings] of Object.entries(item.HostConfig.PortBindings ?? {})) {
      for (const binding of bindings)
        args.push("--publish", "127.0.0.1:" + binding.HostPort + ":" + port);
    }
    const health = item.Config.Healthcheck?.Test;
    if (name === "cxapp-mariadb") {
      args.push(
        "--health-cmd",
        'MYSQL_PWD="$MARIADB_ROOT_PASSWORD" mariadb --no-defaults --user=root --protocol=tcp --host=127.0.0.1 -e "SELECT 1" >/dev/null'
      );
    } else if (health?.[0] === "CMD-SHELL") {
      args.push("--health-cmd", health[1]);
    } else if (health?.[0] === "CMD") {
      args.push("--health-cmd", health.slice(1).join(" "));
    }
    args.push(item.Config.Image, ...(item.Config.Cmd ?? []));
    if (name === "cxapp-mariadb") args.push("--event-scheduler=OFF");
    docker(args);
  } else {
    const networks = JSON.parse(
      docker(["inspect", "--format", "{{json .NetworkSettings.Networks}}", name])
    );
    const local = networks[network];
    if (aliases.some((value) => !local?.Aliases?.includes(value))) {
      if (local) docker(["network", "disconnect", network, name]);
      docker(["network", "connect", ...aliasArgs, network, name]);
    }
  }
  docker(["start", name]);
}

async function healthy(name) {
  for (let i = 0; i < 60; i++) {
    const state = docker([
      "inspect",
      "--format",
      "{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}",
      name
    ]);
    if (state === "running healthy") return;
    if (/^(exited|dead)/u.test(state)) break;
    await delay(2000);
  }
  throw new Error("Container failed its health check: " + name);
}

await start(containers[0]);
await healthy("cxapp-mariadb");
if (!completed("database")) {
  console.log("Importing the MariaDB snapshot into local Docker");
  const child = spawn(
    "docker",
    [
      "--context",
      "desktop-linux",
      "exec",
      "-i",
      "cxapp-mariadb",
      "sh",
      "-ec",
      'export MYSQL_PWD="$MARIADB_ROOT_PASSWORD"; exec mariadb --no-defaults --user=root --binary-mode'
    ],
    { stdio: ["pipe", "ignore", "inherit"] }
  );
  const done = new Promise((ok, fail) => {
    child.once("error", fail);
    child.once("exit", (code) =>
      code === 0 ? ok() : fail(new Error("Local database import failed: " + code))
    );
  });
  await Promise.all([
    done,
    pipeline(createReadStream(join(source, "mariadb.sql.gz")), createGunzip(), child.stdin)
  ]);
  docker([
    "exec",
    "cxapp-mariadb",
    "sh",
    "-ec",
    'export MYSQL_PWD="$MARIADB_ROOT_PASSWORD"; mariadb --no-defaults --user=root -e "FLUSH PRIVILEGES"'
  ]);
  await mark("database");
}
await Promise.all(containers.slice(1, 3).map(start));
await Promise.all(["cxapp-redis", "cxapp-media"].map(healthy));
const masterDatabase = containers[3].Config.Env.find((line) =>
  line.startsWith("DB_MASTER_NAME=")
)?.slice(15);
if (!/^[A-Za-z0-9_]+$/u.test(masterDatabase ?? ""))
  throw new Error("Invalid master database name.");
const externalTenants = docker([
  "exec",
  "cxapp-mariadb",
  "sh",
  "-ec",
  'export MYSQL_PWD="$MARIADB_ROOT_PASSWORD"; exec mariadb --no-defaults -uroot -N -e "$1"',
  "mariadb",
  "SELECT COUNT(*) FROM " +
    masterDatabase +
    ".tenants WHERE COALESCE(db_host,'') NOT IN ('','cxapp-mariadb','mariadb')"
]);
if (externalTenants !== "0") {
  throw new Error(
    "Refusing API startup because the cloned tenant registry contains a non-local database host."
  );
}
await start(containers[3]);
await healthy("cxapp-api");
await start(containers[4]);
await healthy("cxapp-web");
console.log(
  docker(["ps", "--filter", "label=" + label, "--format", "{{.Names}} {{.Image}} {{.Status}}"])
);
const probe = `
const mysql = require("mysql2/promise");
const e = process.env;
async function check(host, port, user, password, database, query) {
  const connection = await mysql.createConnection({host, port: Number(port), user, password, database});
  try { return (await connection.query(query))[0][0]; }
  finally { await connection.end(); }
}
(async () => {
  const master = await check(e.DB_HOST, e.DB_PORT, e.DB_USER, e.DB_PASSWORD, e.DB_MASTER_NAME,
    "SELECT VERSION() AS version, DATABASE() AS databaseName, @@event_scheduler AS eventScheduler, (SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE SCHEMA_NAME NOT IN ('mysql','sys','information_schema','performance_schema')) AS visibleSchemas, (SELECT COUNT(*) FROM tenants) AS tenantRecords");
  const fileManager = await check(e.FILE_MANAGER_DB_HOST, e.FILE_MANAGER_DB_PORT, e.FILE_MANAGER_DB_USER, e.FILE_MANAGER_DB_PASSWORD, e.FILE_MANAGER_DB_NAME,
    "SELECT DATABASE() AS databaseName, 1 AS connected");
  const localApi = await fetch("http://127.0.0.1:" + e.PLATFORM_API_PORT + "/health");
  const web = await fetch("http://cxapp-web/");
  const proxy = await fetch("http://cxapp-web/api/platform/health");
  const media = await fetch("http://cxapp-media/");
  if (!localApi.ok || !web.ok || !proxy.ok || !media.ok || master.eventScheduler !== "OFF") {
    throw Error("HTTP or database guard check failed");
  }
  console.log(JSON.stringify({ master, fileManager, api: localApi.status, web: web.status,
    webProxy: proxy.status, fileBrowser: media.status }));
})().catch(error => { console.error(error.code ?? error.message); process.exitCode = 1; });
`;
console.log(docker(["exec", "cxapp-api", "node", "--input-type=commonjs", "-e", probe]));

const endpoints = [
  ["cxapp-web", "/"],
  ["cxapp-web", "/api/platform/health"],
  ["cxapp-api", "/health"],
  ["cxapp-media", "/"]
];
for (const [name, path] of endpoints) {
  const item = containers.find((container) => container.Name === "/" + name);
  const port = Object.values(item.HostConfig.PortBindings)[0][0].HostPort;
  const url = "http://127.0.0.1:" + port + path;
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok)
    throw new Error(name + " failed its direct port check: HTTP " + response.status);
  console.log(url + " returned HTTP " + response.status);
}
