import type { Metadata } from 'next';
import Link from 'next/link';
import {
  GameCard,
  HomeStorageBanner,
  SiteFooter,
  SiteHeader,
} from '../components/site/index.ts';
import { listGames } from '../games/registry.ts';
import { getFeaturedGame, getGamePath } from '../lib/gameNavigation.ts';
import styles from '../components/site/SiteNavigation.module.css';

export const metadata: Metadata = {
  title: 'Almost100 — Bạn có thể đạt 100%?',
  description:
    'Mười thử thách độ chính xác tưởng chừng đơn giản: Vẽ vòng tròn, Tìm tâm, Đếm 10 giây, Chia đôi hình, Vẽ đường thẳng, Ước lượng góc, Quả bóng vô hình, Đổ đầy chính xác, Pha màu và Ghi nhớ kích thước.',
};

export default function Home() {
  const games = listGames();
  const featuredGame = getFeaturedGame();
  const featuredPath = getGamePath(featuredGame.slug);

  return (
    <>
      <SiteHeader />
      <main>
        <section className={styles.hero} aria-labelledby="home-hero-title">
          <div className={styles.heroBadge}>
            Chỉ sai số bằng 0 mới đạt 100,00%
          </div>
          <h1 id="home-hero-title" className={styles.heroTitle}>
            Bạn có thể đạt <em>100%</em>?
          </h1>
          <p className={styles.heroSub}>
            Những thử thách tưởng chừng đơn giản. Nhưng hoàn hảo thì không dễ.
          </p>
          <div className={styles.heroActions}>
            <Link
              href={featuredPath}
              prefetch={false}
              className={styles.heroPrimaryCta}
              data-testid="hero-try-now"
            >
              Thử ngay
            </Link>
            <Link
              href="/vi/best/"
              prefetch={false}
              className={styles.heroSecondaryCta}
            >
              Kỷ lục
            </Link>
          </div>
        </section>

        <HomeStorageBanner />

        <section
          className={styles.gridSection}
          aria-labelledby="home-games-heading"
        >
          <h2 id="home-games-heading" className={styles.sectionHeading}>
            Danh sách thử thách
          </h2>
          <div className={styles.grid} data-testid="home-games-grid">
            {games.map((game) => (
              <GameCard key={game.id} game={game} />
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
