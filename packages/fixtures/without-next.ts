import kemptlint from "kemptlint/oxlint"

export default {
  extends: [kemptlint],
  ignorePatterns: ["**/node_modules"],
  options: { typeAware: true },
}
