import { defineConfig, globalIgnores, includeIgnoreFile } from "eslint/config"
import tseslint from "typescript-eslint"

const noComments = {
  create: ({ report, sourceCode }) => ({
    Program: () => {
      for (const comment of sourceCode.getAllComments()) {
        if (!sourceCode.getText(comment).startsWith("#!")) {
          report({ loc: comment.loc, messageId: "comment" })
        }
      }
    },
  }),
  meta: {
    messages: {
      comment:
        "No comments. Put a decision in docs/adr and a workaround in an issue, or say it with a name or a test.",
    },
    schema: [],
    type: "suggestion",
  },
}

const wholeLineComments = (pattern) => ({
  parse: (text) => {
    const lines = text.split("\n")
    const comments = []
    let offset = 0
    for (const [index, line] of lines.entries()) {
      const column = line.search(/\S/)
      if (pattern.test(line)) {
        comments.push({
          loc: {
            end: { column: line.length, line: index + 1 },
            start: { column, line: index + 1 },
          },
          range: [offset + column, offset + line.length],
          type: "Line",
          value: line.trim(),
        })
      }
      offset += line.length + 1
    }
    return {
      body: [],
      comments,
      loc: {
        end: { column: lines.at(-1)?.length ?? 0, line: lines.length },
        start: { column: 0, line: 1 },
      },
      range: [0, text.length],
      sourceType: "module",
      tokens: [],
      type: "Program",
    }
  },
})

export default defineConfig([
  includeIgnoreFile(`${import.meta.dirname}/../../.gitignore`),
  globalIgnores([
    ".claude",
    "apps/site/src/examples",
    "packages/fixtures",
    "pnpm-lock.yaml",
  ]),
  {
    files: ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
    languageOptions: { parser: tseslint.parser },
  },
  {
    files: ["**/*.{css,astro,grit}"],
    languageOptions: { parser: wholeLineComments(/^\s*(\/\/|\{?\/\*|<!--)/) },
  },
  {
    files: ["**/*.{sh,yml,yaml}"],
    languageOptions: { parser: wholeLineComments(/^\s*#(?!!)/) },
  },
  {
    linterOptions: { noInlineConfig: true },
    plugins: { local: { rules: { "no-comments": noComments } } },
    rules: { "local/no-comments": "error" },
  },
])
