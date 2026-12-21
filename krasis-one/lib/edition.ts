/**
 * Which app this build is.
 * - The real app (default): invite-only sign-in, then the signed-in brand's own live data. Nothing else.
 * - A demo (NEXT_PUBLIC_DEMO=1): the walkthrough with sample data and no sign-in
 *   (the café at /demo, the studio at /studio).
 */
export const demoEdition = process.env.NEXT_PUBLIC_DEMO === "1";
