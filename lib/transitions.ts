/*
 * Navigation types for the page changes between the home screen and the inner pages
 * (see the ViewTransition wrappers in the home page and the (pages) layout, the ring
 * marker in the root layout, and the ring-* rules in globals.css).
 */

/** Home → Work / About: a thin ring spreads from the bottom centre and the page clears in behind it. */
export const OPEN = "ring-open";
/** Work / About → home: the ring closes back to the bottom centre, the home screen clearing in outside it. */
export const CLOSE = "ring-close";
