import { redirect } from "next/navigation";

// The marketing site lands in Phase 7; until then the root opens the product.
export default function Root() {
  redirect("/app/home");
}
