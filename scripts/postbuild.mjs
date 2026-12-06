import { chmod, readFile, writeFile } from "node:fs/promises";

const path = new URL("../dist/cli.js", import.meta.url);
let body = await readFile(path, "utf8");
if (!body.startsWith("#!")) {
  body = `#!/usr/bin/env node\n${body}`;
  await writeFile(path, body);
}
await chmod(path, 0o755);
