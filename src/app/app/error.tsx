"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import styles from "./app-state.module.css";

/**
 * Error boundary for the protected `/app/*` routes. Catches any
 * uncaught error in a server component or client effect and shows a
 * plain fallback inside the shell while logging to Sentry. "Try again"
 * resets the boundary's error state and re-renders the failed segment.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className={styles.state}>
      <div className={styles.body} role="alert">
        <span className={styles.kicker}>Something went wrong</span>
        <h2 className={styles.title}>This page didn&rsquo;t load.</h2>
        <p className={styles.text}>
          Your work is saved. Try again, or go back to Home. We have a record
          of the problem and will look into it.
        </p>
        {error.digest ? (
          <p className={styles.reference}>Reference {error.digest}</p>
        ) : null}
        <div className={styles.actions}>
          <button type="button" onClick={reset} className={styles.primary}>
            Try again
          </button>
          <Link href="/app/home" className={styles.action}>
            Go to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
