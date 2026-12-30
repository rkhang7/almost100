import Link from 'next/link';
import {
  GameCard,
  HomeStorageBanner,
  SiteFooter,
  SiteHeader,
} from './index.ts';
import { listGames } from '../../games/registry.ts';
import { getFeaturedGame } from '../../lib/gameNavigation.ts';
import {
  getDictionary,
  getLocalizedGamePath,
  getLocalizedRecordsPath,
  type Locale,
} from '../../i18n/index.ts';
import styles from './SiteNavigation.module.css';

export function HomePageContent({ locale }: { readonly locale: Locale }) {
  const dict = getDictionary(locale);
  const games = listGames();
  const featuredGame = getFeaturedGame();
  const featuredPath = getLocalizedGamePath(featuredGame.slug, locale);
  const recordsPath = getLocalizedRecordsPath(locale);

  return (
    <>
      <SiteHeader />
      <main id="main-content">
        <section className={styles.hero} aria-labelledby="home-hero-title">
          <div className={styles.heroBadge}>{dict.home.heroBadge}</div>
          <h1 id="home-hero-title" className={styles.heroTitle}>
            {dict.home.heroTitleBefore}
            <em>{dict.home.heroTitleEmphasis}</em>
            {dict.home.heroTitleAfter}
          </h1>
          <p className={styles.heroSub}>{dict.home.heroSubtitle}</p>
          <div className={styles.heroActions}>
            <Link
              href={featuredPath}
              prefetch={false}
              className={styles.heroPrimaryCta}
              data-testid="hero-try-now"
            >
              {dict.home.ctaPlay}
            </Link>
            <Link
              href={recordsPath}
              prefetch={false}
              className={styles.heroSecondaryCta}
            >
              {dict.home.ctaRecords}
            </Link>
          </div>
        </section>

        <HomeStorageBanner />

        <section
          className={styles.gridSection}
          aria-labelledby="home-games-heading"
        >
          <h2 id="home-games-heading" className={styles.sectionHeading}>
            {dict.home.gamesHeading}
          </h2>
          <div className={styles.grid} data-testid="home-games-grid">
            {games.map((game) => (
              <GameCard key={game.id} game={game} locale={locale} />
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
