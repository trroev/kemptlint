// @ts-expect-error: only Safari on iOS has this, so it isn't in the types
export const isInstalled = navigator.standalone === true
