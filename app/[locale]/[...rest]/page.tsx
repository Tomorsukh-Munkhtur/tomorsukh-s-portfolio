import { notFound } from "next/navigation";

/*
 * This page never renders (it always hands over to the 404), so Next has nothing to check
 * for an instant navigation here.
 */
export const instant = false;

/**
 * Any address under a language that matches no page (say /mn/abc) lands here and shows the
 * site's own 404 (../not-found.tsx) inside the site's layout, rather than Next's plain one.
 */
export default function UnknownPage() {
  notFound();
}
