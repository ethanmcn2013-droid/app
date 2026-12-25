import Link from "next/link";
import { WeddingLink } from "@/components/app/wedding-link";
import { PROJECT_APP_PATH } from "@/lib/product-urls";
import styles from "./wedding-hub.module.css";

export type WeddingHubProject = Readonly<{
  id: string;
  name: string;
  href: string;
}>;

/** Every wedding somebody can open. Each leads to its Guests, which checks for
 * itself who may see it, and Money and Seating are beside it in the sidebar. */
export function WeddingHub({
  projects,
  available = true,
}: {
  projects: readonly WeddingHubProject[];
  available?: boolean;
}) {
  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Wedding hub</h1>
            <p className={styles.intro}>Guests, Money, Seating and Run sheet for every wedding you can open.</p>
          </div>
          <WeddingLink page={PROJECT_APP_PATH} className={styles.projectsLink}>
            Choose or create a project
          </WeddingLink>
        </header>

        <div className={styles.content}>
          <section className={styles.projects} aria-labelledby="wedding-projects-title">
            <div className={styles.sectionHeading}>
              <h2 id="wedding-projects-title">Your weddings</h2>
              {available && projects.length > 0 ? <span>{projects.length}</span> : null}
            </div>

            {!available ? (
              <div className={styles.empty} role="status">
                <h3>Your weddings aren’t available right now</h3>
                <p>Try again in a moment, or open Projects to choose a wedding.</p>
                <WeddingLink page={PROJECT_APP_PATH} className={styles.recoveryLink}>Open Projects</WeddingLink>
              </div>
            ) : projects.length > 0 ? (
              <ul className={styles.projectList}>
                {projects.map((project) => (
                  <li key={project.id}>
                    <Link href={project.href} className={styles.projectLink}>
                      <span className={styles.projectText}>
                        <span className={styles.projectName}>{project.name}</span>
                        <span className={styles.projectAction}>Open Guests</span>
                      </span>
                      <svg className={styles.chevron} viewBox="0 0 20 20" fill="none" aria-hidden="true">
                        <path d="m7.5 4.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className={styles.empty}>
                <h3>No weddings yet</h3>
                <p>Guests, Money, Seating and Run sheet open on a project made for a wedding. Start one in Projects, or ask whoever has yours to invite you.</p>
                <WeddingLink page={PROJECT_APP_PATH} className={styles.recoveryLink}>Go to Projects</WeddingLink>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
