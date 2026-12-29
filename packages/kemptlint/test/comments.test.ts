import assert from "node:assert/strict"
import { join } from "node:path"
import { describe, test } from "node:test"
import { ESLint } from "eslint"

const packageDir = join(import.meta.dirname, "..")
const eslint = new ESLint({
  cwd: join(packageDir, "../.."),
  overrideConfigFile: join(packageDir, "comments.config.js"),
})

const linesWithComments = async (
  filePath: string,
  source: string
): Promise<number[]> => {
  const [result] = await eslint.lintText(source, { filePath })
  assert.ok(result, `${filePath} is ignored`)
  return result.messages
    .filter(({ ruleId }) => ruleId === "local/no-comments")
    .map(({ line }) => line)
}

describe("the comment ban in this repo", () => {
  for (const [filePath, source, lines] of [
    ["a.ts", 'const a = "// text"\n/** Doc. */\nconst b = 1 // One.\n', [2, 3]],
    ["a.tsx", "const a = (\n  <p>\n    {/* Hidden. */}\n  </p>\n)\n", [3]],
    ["a.js", "#!/usr/bin/env node\n// Line.\n", [2]],
    ["a.ts", "// eslint-disable-next-line\n// Line.\n", [1, 2]],
    ["a.sh", '#!/usr/bin/env bash\n  # Line.\necho "# text"\n', [2]],
    [".github/a.yml", "# Line.\n- uses: a/b@c # v1.0.0\n", [1]],
    ["a.css", "/* Line. */\n#id {\n  color: red;\n}\n", [1]],
    ["a.astro", "---\n// Line.\n---\n<a href='https://a.b'>#</a>\n", [2]],
    ["b.astro", "<p>\n  {/* Hidden. */}\n  <!-- Sent. -->\n</p>\n", [2, 3]],
  ] as const) {
    test(`${filePath}: ${JSON.stringify(source)}`, async () => {
      assert.deepEqual(await linesWithComments(filePath, source), lines)
    })
  }
})
