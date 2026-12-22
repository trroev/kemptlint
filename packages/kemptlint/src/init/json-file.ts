import type { JSONPath } from "jsonc-parser"

import { readFileSync, writeFileSync } from "node:fs"
import {
  applyEdits,
  findNodeAtLocation,
  modify,
  parse,
  parseTree,
} from "jsonc-parser"

/** Reads JSON that may hold comments and trailing commas. */
// Typed by the caller, like JSON.parse.
// biome-ignore lint/suspicious/noExplicitAny: matches JSON.parse and jsonc-parser
export const readJsonc = (path: string): any =>
  parse(readFileSync(path, "utf8"), [], { allowTrailingComma: true })

/** One change to a JSON file. `undefined` removes the key. */
export type JsonEdit = { path: JSONPath; value: unknown }

const inline = (values: string[]): string =>
  `[${values.map((value) => JSON.stringify(value)).join(", ")}]`

/** Adds a base to the end of a tsconfig's `extends`, on one line as formatters want it. */
export const appendExtends = (path: string, base: string): void => {
  const text = readFileSync(path, "utf8")
  const root = parseTree(text, [], { allowTrailingComma: true })
  const current = root && findNodeAtLocation(root, ["extends"])
  if (!current) {
    editJson(path, [{ path: ["extends"], value: base }], { isFirst: true })
    return
  }

  const last = current.children?.at(-1)
  let edit = {
    content: inline([base]),
    length: current.length,
    offset: current.offset,
  }
  if (last) {
    // Matches how the list is written, one line or several.
    const lead = /\s*$/.exec(text.slice(current.offset + 1, last.offset))?.[0]
    const isMultiline = lead?.includes("\n")
    edit = {
      content: `,${isMultiline ? lead : " "}${JSON.stringify(base)}`,
      length: 0,
      offset: last.offset + last.length,
    }
  } else if (typeof current.value === "string") {
    edit.content = inline([current.value, base])
  }
  writeFileSync(path, applyEdits(text, [edit]))
}

/** Edits a JSON file in place, keeping its comments, order and indentation. */
export const editJson = (
  path: string,
  edits: JsonEdit[],
  { isFirst = false }: { isFirst?: boolean } = {},
): void => {
  const before = readFileSync(path, "utf8")
  const [, indent = "  "] = /^([ \t]+)\S/m.exec(before) ?? []
  const formattingOptions = {
    eol: before.includes("\r\n") ? "\r\n" : "\n",
    insertSpaces: !indent.startsWith("\t"),
    tabSize: indent.length,
  }
  const after = edits.reduce(
    (text, { path: at, value }) =>
      applyEdits(
        text,
        modify(text, at, value, {
          formattingOptions,
          ...(isFirst && { getInsertionIndex: () => 0 }),
        }),
      ),
    before,
  )
  if (after !== before) {
    writeFileSync(path, after)
  }
}
