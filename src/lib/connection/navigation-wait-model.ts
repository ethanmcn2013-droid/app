/**
 * Pure part of the navigation wait: a router whose push and replace run
 * inside `start` (a transition), and whose other methods are the router's own.
 */

/** Runs a navigation inside a transition. */
export type Start = (navigate: () => void) => void;

type RouterLike = {
  push: (href: string, options?: never) => void;
  replace: (href: string, options?: never) => void;
};

export function waitingRouter<R extends RouterLike>(router: R, start: Start): R {
  return {
    ...router,
    push: ((href: string, options?: never) => start(() => router.push(href, options))) as R["push"],
    replace: ((href: string, options?: never) => start(() => router.replace(href, options))) as R["replace"],
  };
}
