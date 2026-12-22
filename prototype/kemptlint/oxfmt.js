// Generated from conventions.ts
export default {
  "printWidth": 80,
  "sortImports": {
    "customGroups": [
      {
        "groupName": "react-next",
        "modifiers": [
          "value"
        ],
        "elementNamePattern": [
          "react",
          "react/**",
          "next",
          "next/**"
        ]
      }
    ],
    "groups": [
      "type-builtin",
      {
        "newlinesBetween": false
      },
      "type-external",
      {
        "newlinesBetween": false
      },
      [
        "type-internal",
        "type-subpath"
      ],
      {
        "newlinesBetween": false
      },
      "type-parent",
      {
        "newlinesBetween": false
      },
      [
        "type-sibling",
        "type-index"
      ],
      "react-next",
      "value-builtin",
      {
        "newlinesBetween": false
      },
      "value-external",
      [
        "value-internal",
        "value-subpath"
      ],
      {
        "newlinesBetween": false
      },
      "value-parent",
      {
        "newlinesBetween": false
      },
      [
        "value-sibling",
        "value-index"
      ],
      "unknown"
    ],
    "internalPattern": [
      "~/",
      "@/"
    ],
    "newlinesBetween": true
  },
  "semi": false
}
