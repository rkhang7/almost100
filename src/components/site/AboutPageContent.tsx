import Link from 'next/link';
import { SiteFooter, SiteHeader } from './index.ts';
import { listGames } from '../../games/registry.ts';
import { getFeaturedGame } from '../../lib/gameNavigation.ts';
import {
  getDictionary,
  getLocalizedGamePath,
  getLocalizedHomePath,
  getLocalizedRecordsPath,
  type Locale,
} from '../../i18n/index.ts';
import styles from '../../app/(vi)/vi/about/AboutPage.module.css';

export function AboutPageContent({ locale }: { readonly locale: Locale }) {
  const dict = getDictionary(locale);
  const games = listGames();
  const featured = getFeaturedGame();
  const recordsPath = getLocalizedRecordsPath(locale);
  const homePath = getLocalizedHomePath(locale);
  const featuredTitle = dict.games[featured.id]?.title ?? featured.title;

  return (
    <>
      <SiteHeader />
      <main id="main-content" className={styles.aboutMain}>
        <section className={styles.heroCard} aria-labelledby="about-title">
          <span className={styles.eyebrow}>{dict.about.eyebrow}</span>
          <h1 id="about-title" className={styles.title}>
            {dict.about.title}
          </h1>
          <p className={styles.lead}>{dict.about.lead}</p>
        </section>

        <section className={styles.sectionCard} aria-labelledby="scoring-heading">
          <h2 id="scoring-heading" className={styles.sectionTitle}>
            {dict.about.scoringTitle}
          </h2>
          <p>{dict.about.scoringBody1}</p>
          <div className={styles.formulaBox}>{dict.about.scoringFormula}</div>
          <p>{dict.about.scoringBody2}</p>
        </section>

        <section className={styles.sectionCard} aria-labelledby="perfect-heading">
          <h2 id="perfect-heading" className={styles.sectionTitle}>
            {dict.about.perfectTitle}
          </h2>
          <ul>
            {dict.about.perfectItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="games-rules-heading">
          <h2 id="games-rules-heading" className={styles.sectionTitle}>
            {dict.about.gamesTitle}
          </h2>
          <div className={styles.gameGrid}>
            {games.map((game) => {
              const info = dict.games[game.id];
              const gameTitle = info?.title ?? game.title;
              return (
                <article key={game.id} className={styles.gameRuleCard}>
                  <h3
                    className={styles.gameBadge}
                    style={{ background: game.accentColor }}
                  >
                    {gameTitle}
                  </h3>
                  <p>{info?.ruleExplanation ?? game.description}</p>
                  <Link
                    href={getLocalizedGamePath(game.slug, locale)}
                    prefetch={false}
                    className={styles.gamePlayLink}
                  >
                    {dict.about.playGamePrefix} {gameTitle}
                  </Link>
                </article>
              );
            })}
          </div>
        </section>

        <section className={styles.sectionCard} aria-labelledby="records-rule-heading">
          <h2 id="records-rule-heading" className={styles.sectionTitle}>
            {dict.about.recordsTitle}
          </h2>
          <ul>
            {dict.about.recordsItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className={styles.sectionCard} aria-labelledby="device-limits-heading">
          <h2 id="device-limits-heading" className={styles.sectionTitle}>
            {dict.about.limitsTitle}
          </h2>
          <p>{dict.about.limitsBody}</p>
        </section>

        <section className={styles.sectionCard} aria-labelledby="privacy-heading">
          <h2 id="privacy-heading" className={styles.sectionTitle}>
            {dict.about.privacyTitle}
          </h2>
          <ul>
            {dict.about.privacyItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className={styles.actionsRow}>
            <Link
              href={getLocalizedGamePath(featured.slug, locale)}
              prefetch={false}
              className={styles.primaryLink}
            >
              {dict.about.tryPrefix} {featuredTitle}
            </Link>
            <Link href={recordsPath} prefetch={false} className={styles.secondaryLink}>
              {dict.about.viewRecords}
            </Link>
            <Link href={homePath} prefetch={false} className={styles.secondaryLink}>
              {dict.about.backHome}
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
