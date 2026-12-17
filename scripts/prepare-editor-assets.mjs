import { cp, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const source = dirname(require.resolve("vditor"));
const target = fileURLToPath(new URL("../public/vditor/dist/", import.meta.url));

await mkdir(target, { recursive: true });
// Vditor 运行时按固定路径加载语言、解析器、主题和公式等资源。
for (const entry of ["js", "css", "images"]) {
  await cp(join(source, entry), join(target, entry), { recursive: true });
}
await cp(join(source, "..", "LICENSE"), join(target, "LICENSE"));
