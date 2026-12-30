import Link from 'next/link';
import { getDictionary, getLocalizedGamePath, type Locale } from '../../i18n/index.ts';
import { buildGameJsonLd } from '../../lib/seo.ts';
import styles from './GameSeoSection.module.css';

export interface GameSeoSectionProps {
  readonly slug: string;
  readonly locale: Locale;
}

/**
 * Static Server-Component SEO content rendered directly into HTML at build time:
 * instructions, scoring formula + PRD examples, device limitations, >=2 related games,
 * and JSON-LD structured data.
 */
export function GameSeoSection({ slug, locale }: GameSeoSectionProps) {
  const dict = getDictionary(locale);
  const game = dict.games[slug];
  if (!game) {
    return null;
  }

  const related = game.relatedGameIds
    .map((id) => ({ id, info: dict.games[id] }))
    .filter((entry): entry is { id: string; info: NonNullable<typeof entry.info> } => Boolean(entry.info));

  const jsonLd = buildGameJsonLd(slug, locale);

  return (
    <section
      className={styles.seoSection}
      aria-labelledby={`seo-heading-${slug}`}
      data-testid="game-seo-section"
    >
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      ) : null}

      <div className={styles.grid}>
        <article className={styles.card}>
          <h2 id={`seo-heading-${slug}`} className={styles.heading}>
            {game.instructionsTitle}
          </h2>
          <ol className={styles.list}>
            {game.instructions.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </article>

        <article className={styles.card}>
          <h2 className={styles.heading}>{game.scoringTitle}</h2>
          <p className={styles.text}>{game.scoringSummary}</p>
          <p className={styles.formula}>{game.scoringFormula}</p>
          <ul className={styles.examples}>
            {game.scoringExamples.map((ex) => (
              <li key={ex.label}>
                <strong>{ex.label}:</strong> {ex.detail}
              </li>
            ))}
          </ul>
        </article>

        <article className={styles.card}>
          <h2 className={styles.heading}>{game.deviceLimitsTitle}</h2>
          <ul className={styles.list}>
            {game.deviceLimits.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </article>

        {related.length > 0 ? (
          <article className={styles.card}>
            <h2 className={styles.heading}>{dict.gameShell.relatedGamesHeading}</h2>
            <div className={styles.relatedLinks}>
              {related.map((item) => (
                <Link
                  key={item.id}
                  href={getLocalizedGamePath(item.id, locale)}
                  prefetch={false}
                  className={styles.relatedLink}
                  data-testid={`related-game-${item.id}`}
                >
                  {item.info.title}
                </Link>
              ))}
            </div>
          </article>
        ) : null}
      </div>
    </section>
  );
}
