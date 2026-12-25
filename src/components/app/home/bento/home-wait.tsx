"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { HomeTabs } from "@/components/shell/home-tabs";
import { HOME_APP_PATH } from "@/lib/product-urls";
import { splitWeddingPath } from "@/lib/projects/wedding-address";
import styles from "./home-bento.module.css";
import { WeddingCardWait } from "./wedding-card";

function Bone({ width, height = 12 }: { width: string; height?: number }) {
  return <span className={styles.bone} style={{ width, height }} />;
}

/**
 * Home on its way, in Home's own shape: the greeting, the wedding's card, the
 * countdown beside done this week, the four cards and the year. Each has the
 * place and the height it is going to have (home-bento.module.css), so nothing
 * lands anywhere else than where it stood. No figure is made up, and only a
 * wait that takes longer breathes.
 */
export function HomeWait() {
  return (
    <div className={`${styles.page} thin-scroll`} aria-hidden="true">
      <div className={`${styles.inner} ${styles.loading}`}>
        <div className={styles.head}>
          <h1 className={styles.h1}><Bone width="260px" height={22} /></h1>
          <p className={styles.date}><Bone width="150px" /></p>
        </div>
        <WeddingCardWait />
        <div className={styles.bento}>
          <div className={`${styles.tile} ${styles.s7} ${styles.boneHero}`}>
            <Bone width="120px" />
            <Bone width="45%" height={20} />
            <Bone width="96px" height={64} />
          </div>
          <div className={`${styles.tile} ${styles.s5} ${styles.boneWeek}`}>
            <Bone width="110px" />
            <Bone width="56px" height={44} />
            <Bone width="80%" />
          </div>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`${styles.card} ${styles.boneCard}`}>
              <Bone width="40px" height={40} />
              <Bone width="48px" height={24} />
              <Bone width="70%" />
            </div>
          ))}
          <div className={`${styles.tile} ${styles.s12} ${styles.boneYear}`}>
            <Bone width="90px" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * For the waits that come before Home's own loading file: the address names
 * Home already, so it stands in its shape and with its tabs from the first
 * picture on, and the three follow each other unseen. Every other page waits
 * as the children say.
 */
export function HomeOnItsWay({ children }: { children: ReactNode }) {
  const { wedding, page } = splitWeddingPath(usePathname() ?? "");
  if (!wedding || page !== HOME_APP_PATH) return children;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <HomeTabs />
      <HomeWait />
    </div>
  );
}
