"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { HomePictureWait } from "@/components/app/home/picture/home-picture-ground";
import { useStays } from "@/components/app/wedding/tools/tools-wait";
import { TOOLS_ON } from "@/components/app/wedding/tools/which";
import { HomeTabs } from "@/components/shell/home-tabs";
import { useIsWedding } from "@/components/shell/hub-pages";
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
 * While nobody has said whether this is a wedding, both waits are in the page.
 * The first answer of the server has the sidebar in it, and that has a row for
 * the guests of the wedding in the address when it is one.
 */
const WEDDING = `html:has(nav[data-group="wedding-hub"] a[href$="/guests"])`;
const SHOW_LIKELY = `[data-home-wait="picture"]{display:none}${WEDDING} [data-home-wait="picture"]{display:block}${WEDDING} [data-home-wait="before"]{display:none}`;

/**
 * Home is on its way. A wedding's is the picture of its day: from another page
 * that one stays in sight until the picture is whole, and opened by its address
 * it waits on the picture's own ground. Any other project's stands in its shape
 * and with its tabs from the first picture on.
 */
export function HomeComing() {
  const { wedding } = splitWeddingPath(usePathname() ?? "");
  const said = useIsWedding(wedding), pictured = TOOLS_ON ? said : false;
  useStays(pictured === true);
  if (pictured) return <HomePictureWait />;
  const before = (
    <div className="flex h-full min-h-0 flex-col" data-home-wait={pictured === null ? "before" : undefined}>
      <HomeTabs />
      <HomeWait />
    </div>
  );
  return pictured === false ? before : <><style>{SHOW_LIKELY}</style><div data-home-wait="picture"><HomePictureWait /></div>{before}</>;
}

/**
 * For the waits that come before Home's own loading file: the same there, so
 * the three follow each other unseen. Every other page waits as the children say.
 */
export function HomeOnItsWay({ children = null }: { children?: ReactNode }) {
  const { wedding, page } = splitWeddingPath(usePathname() ?? "");
  return wedding !== null && page === HOME_APP_PATH ? <HomeComing /> : children;
}
