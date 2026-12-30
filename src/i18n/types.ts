export type Locale = 'vi' | 'en';

export const SUPPORTED_LOCALES: readonly Locale[] = Object.freeze(['vi', 'en']);
export const DEFAULT_LOCALE: Locale = 'vi';
export const LOCALE_STORAGE_KEY = 'almost100.locale';

export interface GameSeoExample {
  readonly label: string;
  readonly detail: string;
}

export interface GameTranslation {
  readonly title: string;
  readonly shortDescription: string;
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly instructionsTitle: string;
  readonly instructions: readonly string[];
  readonly scoringTitle: string;
  readonly scoringSummary: string;
  readonly scoringFormula: string;
  readonly scoringExamples: readonly GameSeoExample[];
  readonly deviceLimitsTitle: string;
  readonly deviceLimits: readonly string[];
  readonly relatedGameIds: readonly string[];
  readonly ruleExplanation: string;
}

export interface Dictionary {
  readonly locale: Locale;
  readonly htmlLang: string;
  readonly intlLocale: string;
  readonly siteName: string;
  readonly skipToContent: string;
  readonly nav: {
    readonly home: string;
    readonly games: string;
    readonly records: string;
    readonly about: string;
    readonly openMenu: string;
    readonly closeMenu: string;
    readonly menuLabel: string;
    readonly mainNavLabel: string;
    readonly footerNavLabel: string;
    readonly languageSwitcherLabel: string;
    readonly switchToVi: string;
    readonly switchToEn: string;
  };
  readonly footer: {
    readonly tagline: string;
    readonly note: string;
  };
  readonly home: {
    readonly seoTitle: string;
    readonly seoDescription: string;
    readonly heroBadge: string;
    readonly heroTitleBefore: string;
    readonly heroTitleEmphasis: string;
    readonly heroTitleAfter: string;
    readonly heroSubtitle: string;
    readonly ctaPlay: string;
    readonly ctaRecords: string;
    readonly gamesHeading: string;
    readonly playCardCta: string;
    readonly noRecordYet: string;
    readonly bestPrefix: string;
  };
  readonly gameShell: {
    readonly ready: string;
    readonly playing: string;
    readonly preparing: string;
    readonly personalBest: string;
    readonly cancelRound: string;
    readonly backToHome: string;
    readonly exitGameAria: string;
    readonly retry: string;
    readonly playAgain: string;
    readonly copyResult: string;
    readonly copied: string;
    readonly copyFailed: string;
    readonly share: string;
    readonly shareImage: string;
    readonly nextGame: string;
    readonly relatedGamesHeading: string;
    readonly cancelledTitle: string;
    readonly cancelReasons: Readonly<Record<string, string>>;
    readonly newRecord: string;
    readonly firstRecord: string;
    readonly tiedRecord: string;
    readonly recentAttempts: string;
    readonly vsPrevious: string;
  };
  readonly share: {
    readonly achieved: (score: string) => string;
    readonly challengePrompt: string;
    readonly cardFooter: string;
  };
  readonly records: {
    readonly seoTitle: string;
    readonly seoDescription: string;
    readonly eyebrow: string;
    readonly title: string;
    readonly lead: string;
    readonly emptyTitle: string;
    readonly emptyDescription: string;
    readonly emptyCta: string;
    readonly clearAll: string;
    readonly clearGroup: string;
    readonly confirmClearTitle: string;
    readonly confirmClearBody: string;
    readonly confirm: string;
    readonly cancel: string;
    readonly bestScore: string;
    readonly attemptsCount: (count: number) => string;
    readonly legacyTitle: string;
    readonly legacyNote: string;
    readonly unverifiedLegacy: string;
    readonly inputLabels: Readonly<{
      mouse: string;
      touch: string;
      pen: string;
      keyboard: string;
      unknown: string;
    }>;
    readonly homepageBestLabels: Readonly<{
      mouse: string;
      touch: string;
      pen: string;
      keyboard: string;
      unknown: string;
    }>;
    readonly difficultyStandard: string;
    readonly ruleVersionPrefix: string;
  };
  readonly storage: {
    readonly persistentTitle: string;
    readonly persistentMessage: string;
    readonly conflictTitle: string;
    readonly conflictMessage: string;
    readonly quotaTitle: string;
    readonly quotaMessage: string;
    readonly securityTitle: string;
    readonly securityMessage: string;
    readonly corruptedTitle: string;
    readonly corruptedMessage: string;
    readonly unsupportedTitle: string;
    readonly unsupportedMessage: string;
    readonly writeFailedTitle: string;
    readonly writeFailedMessage: string;
    readonly unavailableTitle: string;
    readonly unavailableMessage: string;
    readonly reloadButton: string;
  };
  readonly about: {
    readonly seoTitle: string;
    readonly seoDescription: string;
    readonly eyebrow: string;
    readonly title: string;
    readonly lead: string;
    readonly scoringTitle: string;
    readonly scoringBody1: string;
    readonly scoringFormula: string;
    readonly scoringBody2: string;
    readonly perfectTitle: string;
    readonly perfectItems: readonly string[];
    readonly gamesTitle: string;
    readonly playGamePrefix: string;
    readonly recordsTitle: string;
    readonly recordsItems: readonly string[];
    readonly limitsTitle: string;
    readonly limitsBody: string;
    readonly privacyTitle: string;
    readonly privacyItems: readonly string[];
    readonly viewRecords: string;
    readonly backHome: string;
    readonly tryPrefix: string;
  };
  readonly games: Readonly<Record<string, GameTranslation>>;
}
