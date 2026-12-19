/** Folder the app is served from ("" locally, "/krasis-one" on GitHub Pages). Public files need it; links don't. */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
