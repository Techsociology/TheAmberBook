export const APP_VERSION = __APP_VERSION__;

/** "0.0.0" is what a local build has; the release workflow sets the real number. */
export const isDevBuild = (version: string = APP_VERSION) => version === "0.0.0";

/** The text shown in the footer: "v1.2.3", or "development build" for a local build. */
export const versionLabel = (version: string = APP_VERSION) => (isDevBuild(version) ? "development build" : `v${version}`);
