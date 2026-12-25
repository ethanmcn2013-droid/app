import { WeddingLink } from "@/components/app/wedding-link";
import { WeddingCard } from "./wedding-card";
import type { HomeWedding } from "@/server/wedding/home";
import { ShellIcon } from "@/components/shell/shell-icons";
import { CREATE_PROJECT_PAGE, CREATE_TASK_PAGE } from "@/lib/shell-create";
import { FILES_APP_PATH, PRODUCT_APP_PATHS, PROJECT_APP_PATH } from "@/lib/product-urls";
import { bigDayBesideWedding, type HomeBento, type StartFigure } from "@/lib/home/home-bento";
import { ActivityCard } from "./activity-card";
import { EnterOnce } from "./enter-once";
import { LaunchCard } from "./launch-card";
import { WeekCard } from "./week-card";
import styles from "./home-bento.module.css";

/**
 * Home (20 October 2026): the authenticated front door.
 *
 * Greeting, then three rows in a fixed order: the launch countdown and done
 * this week side by side, four start cards, then a year of activity.
 * Every figure comes from one model (`buildHomeBento`), so no two sections
 * can disagree. Server component; the charts are client islands.
 */
export function HomeBentoView({ model, targetHref = PROJECT_APP_PATH, wedding = null }: { model: HomeBento; /** Where "Set a target date" goes, with its wedding. Null for whoever can't set it there. */ targetHref?: string | null; wedding?: HomeWedding | null }) {
  const newUser = !model.hasProjects;
  const beside = bigDayBesideWedding(model, wedding?.projectId ?? null);
  return (
    <div className={`${styles.page} thin-scroll`}>
      <EnterOnce className={styles.inner} enterClass={styles.enter}>
        <header className={styles.head}>
          <h1 className={styles.h1}>{newUser ? "Welcome to Signal Studio" : model.greeting}</h1>
          {newUser ? (
            <p className={styles.welcome}>This is Home. It fills in as you add projects and finish tasks.</p>
          ) : (
            <p className={styles.date}>{model.dateLabel}</p>
          )}
        </header>
        {wedding ? <WeddingCard wedding={wedding} counts={!beside.counts} /> : null}
        <div className={styles.bento}>
          {!beside.show ? null : (
            <LaunchCard launches={model.launches} nextBigDay={beside.day} hasProjects={model.hasProjects} targetHref={targetHref} createProjectHref="/welcome" />
          )}
          <WeekCard week={model.week} historyKnown={model.historyKnown} hasProjects={model.hasProjects} dueThisWeek={model.dueThisWeekTotal} wide={!beside.show} />
          <section className={styles.cards} aria-label="Start something">
            <StartCard
              icon={<ShellIcon.tasks />}
              figure={model.start.tasks}
              empty="No tasks yet. Add your first."
              noun="Tasks"
              view={PRODUCT_APP_PATHS.tasks}
              viewLabel={(n) => `View ${n} open tasks`}
              action="New task"
              actionPage={CREATE_TASK_PAGE}
              newUser={newUser}
            />
            <StartCard
              icon={<ShellIcon.projects />}
              figure={model.start.projects}
              empty="Start one for each big piece of work"
              noun="Projects"
              view={PROJECT_APP_PATH}
              viewLabel={(n) => `View ${n} active projects`}
              action="New project"
              actionPage={CREATE_PROJECT_PAGE}
              newUser={newUser}
            />
            <StartCard
              icon={<ShellIcon.files />}
              figure={model.start.files}
              empty="Keep briefs and drafts in one place"
              noun="Files"
              view={FILES_APP_PATH}
              viewLabel={(n) => `View files, ${n} added in the last 30 days`}
              action="Attach to a task"
              actionPage={PRODUCT_APP_PATHS.tasks}
              newUser={newUser}
            />
            <StartCard
              icon={<ShellIcon.timeline />}
              figure={model.start.timeline}
              empty="Map the dates that matter"
              noun="Timeline"
              view={PRODUCT_APP_PATHS.timeline}
              viewLabel={(n) => `Open Timeline, ${n} ${n === 1 ? "date" : "dates"} coming up`}
              action="Open Timeline"
              actionPage={PRODUCT_APP_PATHS.timeline}
              newUser={newUser}
            />
          </section>
          <ActivityCard activity={model.activity} historyKnown={model.historyKnown} hasProjects={model.hasProjects} />
        </div>
      </EnterOnce>
    </div>
  );
}

function StartCard({
  icon,
  figure,
  empty,
  noun,
  view,
  viewLabel,
  action,
  actionPage,
  newUser,
}: Readonly<{
  icon: React.ReactNode;
  figure: StartFigure;
  empty: string;
  noun: string;
  /** The page the card opens. */
  view: string;
  viewLabel: (n: number) => string;
  action: string;
  actionPage: string;
  newUser: boolean;
}>) {
  const known = figure !== null;
  const value = known && !newUser ? figure.value : newUser ? 0 : null;
  return (
    <div className={styles.card}>
      <WeddingLink className={styles.cardLink} page={view} aria-label={value === null ? `Open ${noun}. The count could not be read just now` : viewLabel(value)}>
        <span className={styles.cardIcon} aria-hidden>
          {icon}
        </span>
        <span className={styles.cardKpi}>
          <b>{value ?? "–"}</b>
          <span>
            {newUser ? empty : known ? figure.caption : "could not be read just now"}
            <span className={styles.chev} aria-hidden>
              ›
            </span>
          </span>
        </span>
      </WeddingLink>
      <WeddingLink className={styles.cardGo} page={actionPage}>
        {action}
        <ShellIcon.arrowRight />
      </WeddingLink>
    </div>
  );
}

/** The page could not read its Projects. Nothing is guessed; the way into Tasks stays open. */
export function HomeBentoUnavailable() {
  return (
    <div className={`${styles.page} thin-scroll`}>
      <div className={styles.inner}>
        <header className={styles.head}>
          <h1 className={styles.h1}>Home could not read your work just now</h1>
          <p className={styles.welcome}>Nothing has changed. Try again in a moment, or go straight to your tasks.</p>
        </header>
        <WeddingLink className={`${styles.btn} ${styles.btnPrimary}`} page={PRODUCT_APP_PATHS.tasks}>
          Open Tasks
        </WeddingLink>
      </div>
    </div>
  );
}
