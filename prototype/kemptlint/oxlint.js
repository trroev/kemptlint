// Generated from conventions.ts
export default {
  "plugins": [
    "typescript",
    "unicorn",
    "oxc",
    "import",
    "react"
  ],
  "categories": {
    "correctness": "error"
  },
  "rules": {
    "typescript/no-explicit-any": "error",
    "eslint/max-params": [
      "error",
      {
        "max": 3
      }
    ],
    "typescript/switch-exhaustiveness-check": "error",
    "import/no-default-export": "error",
    "react/no-unstable-nested-components": "error"
  },
  "overrides": [
    {
      "files": [
        "**/*.ts"
      ],
      "rules": {
        "typescript/explicit-module-boundary-types": [
          "error",
          {
            "allowArgumentsExplicitlyTypedAsAny": true
          }
        ]
      }
    },
    {
      "files": [
        "**/*.config.*",
        "**/*.stories.*",
        "**/.storybook/**"
      ],
      "rules": {
        "import/no-default-export": "off"
      }
    }
  ]
}
