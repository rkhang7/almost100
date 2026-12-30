import type { Dictionary } from '../types.ts';

export const enDictionary: Dictionary = Object.freeze({
  locale: 'en',
  htmlLang: 'en',
  intlLocale: 'en-US',
  siteName: 'Almost100',
  skipToContent: 'Skip to main content',
  nav: {
    home: 'Home',
    games: 'Games',
    records: 'Records',
    about: 'About',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    menuLabel: 'Navigation menu',
    mainNavLabel: 'Primary navigation',
    footerNavLabel: 'Footer navigation',
    languageSwitcherLabel: 'Switch language',
    switchToVi: 'Tiếng Việt',
    switchToEn: 'English',
  },
  footer: {
    tagline: 'Only zero measured error earns 100.00%.',
    note: 'Stored locally on your device · No account required · No personal data collected.',
  },
  home: {
    seoTitle: 'Almost100 — Can you reach 100%?',
    seoDescription:
      'Ten deceptively simple precision mini-games: Perfect Circle, Find the Center, 10-Second Timer, Split in Half, Perfect Line, Perfect Angle, Invisible Ball, Perfect Fill, Color Match, and Same Size.',
    heroBadge: 'Only zero error earns 100.00%',
    heroTitleBefore: 'Can you reach ',
    heroTitleEmphasis: '100%',
    heroTitleAfter: '?',
    heroSubtitle:
      'Challenges that look simple. Getting them exact is another story.',
    ctaPlay: 'Try now',
    ctaRecords: 'Records',
    gamesHeading: 'Precision challenges',
    playCardCta: 'Play now',
    noRecordYet: 'No record yet',
    bestPrefix: 'Best',
  },
  gameShell: {
    ready: 'Ready',
    playing: 'Playing',
    preparing: '•••',
    personalBest: 'Personal best',
    cancelRound: 'Cancel round',
    backToHome: 'Back to home',
    exitGameAria: 'Exit game and return to home',
    retry: 'Try again',
    playAgain: 'Play again',
    copyResult: 'Copy result',
    copied: 'Copied!',
    copyFailed: 'Copy failed',
    share: 'Share',
    shareImage: 'Save image card',
    nextGame: 'Next game',
    relatedGamesHeading: 'Related challenges',
    cancelledTitle: 'Round cancelled',
    cancelReasons: {
      USER_CANCELLED: 'You cancelled this round.',
      TAB_HIDDEN: 'This round was cancelled because the tab was hidden.',
      WINDOW_BLUR: 'This round was cancelled because the window lost focus.',
      POINTER_CANCELLED: 'Your touch or drag gesture was interrupted.',
      INPUT_CHANGED: 'The input device changed mid-round.',
      RESIZE: 'The canvas size changed mid-round.',
      TIMEOUT: 'This round timed out.',
      INVALID_INPUT: 'The input did not meet the requirements to be scored.',
    },
    newRecord: 'New personal best!',
    firstRecord: 'First attempt recorded!',
    tiedRecord: 'Tied your best!',
    recentAttempts: 'Recent attempts',
    vsPrevious: 'vs previous',
  },
  share: {
    achieved: (score: string) => `I scored ${score}!`,
    challengePrompt: 'Can you be more accurate than me?',
    cardFooter: 'Only zero error earns 100.00%',
  },
  records: {
    seoTitle: 'Personal Records — Almost100',
    seoDescription:
      'View your personal bests, recent attempt history, and manage locally stored game data on your device.',
    eyebrow: 'Stored locally on device',
    title: 'Personal records',
    lead: 'Results are grouped separately by game, input type, and rules version to keep comparisons fair.',
    emptyTitle: 'No records yet',
    emptyDescription:
      'Play any of the 10 Almost100 challenges. Your personal best and last 20 valid attempts per group will appear here.',
    emptyCta: 'Start playing',
    clearAll: 'Clear all history',
    clearGroup: 'Clear this group',
    confirmClearTitle: 'Confirm clearing data',
    confirmClearBody:
      'This action cannot be undone. Data will only be removed from this browser.',
    confirm: 'Clear data',
    cancel: 'Keep data',
    bestScore: 'Best',
    attemptsCount: (count: number) => `${count} recent attempts`,
    legacyTitle: 'Imported legacy records',
    legacyNote:
      'These entries were migrated from v1 and do not include full deviation details.',
    unverifiedLegacy: 'Legacy (unverified)',
    inputLabels: {
      mouse: 'Mouse',
      touch: 'Touch',
      pen: 'Stylus',
      keyboard: 'Keyboard',
      unknown: 'Unknown',
    },
    homepageBestLabels: {
      mouse: 'Mouse best',
      touch: 'Touch best',
      pen: 'Stylus best',
      keyboard: 'Keyboard best',
      unknown: 'Other best',
    },
    difficultyStandard: 'Standard',
    ruleVersionPrefix: 'Rules v',
  },
  storage: {
    persistentTitle: 'Stored locally on this device',
    persistentMessage:
      'Your best scores and recent history are saved directly in your browser.',
    conflictTitle: 'Data changed in another tab',
    conflictMessage:
      'To avoid overwriting newer data, changes in this tab are currently kept in memory only.',
    quotaTitle: 'Browser storage is full',
    quotaMessage:
      'Unable to write to persistent storage. New results are kept temporarily for this session.',
    securityTitle: 'Local storage is restricted',
    securityMessage:
      'Your browser blocked writing to local storage. Records are currently temporary for this session.',
    corruptedTitle: 'Stored data is corrupted',
    corruptedMessage:
      'Switched to temporary protection mode so the original data is not lost.',
    unsupportedTitle: 'Incompatible data version',
    unsupportedMessage:
      'Existing data belongs to a newer version and is kept read-only.',
    writeFailedTitle: 'Could not save to device',
    writeFailedMessage:
      'Writing data failed. Results are currently kept temporarily for this session.',
    unavailableTitle: 'Using temporary memory',
    unavailableMessage:
      'Persistent storage is unavailable. Data is kept only until you reload or close this page.',
    reloadButton: 'Reload data',
  },
  about: {
    seoTitle: 'About — Almost100',
    seoDescription:
      'Learn about Almost100, the zero-error rule for 100.00%, local record storage, and privacy.',
    eyebrow: 'About & Scoring',
    title: 'What is Almost100?',
    lead: 'Almost100 is a collection of quick precision games that test your visual and timing instincts. Every game is designed for fun and self-tracking — never as an IQ, scientific, or medical test, and no account is required.',
    scoringTitle: 'How scoring works',
    scoringBody1:
      'Each valid attempt measures a non-negative raw error (E) against the game’s normalization scale (S). Scores run from 0.00% to 100.00% alongside the exact error unit so you know how far off you were and in which direction.',
    scoringFormula:
      'Raw score = 100 × max(0, 1 − E / S) · Any positive error (E > 0) is capped at 99.99%',
    scoringBody2:
      'Personal records are compared using the raw normalized error, so two attempts that both display 99.99% can still be ranked accurately.',
    perfectTitle: 'When do you get 100%?',
    perfectItems: [
      'Only an exact measured error of 0 earns 100.00%.',
      'Tiny positive errors are never rounded up to 100%. The UI shows a below-threshold indicator (such as < 0.01) instead of displaying 0.',
      'Cancelled or invalid attempts are never scored and never update your personal best.',
    ],
    gamesTitle: 'Ten precision challenges',
    playGamePrefix: 'Play',
    recordsTitle: 'How records are saved',
    recordsItems: [
      'Records are saved locally in your browser per game, rules version, input type (Mouse, Touch, Stylus, Keyboard), and difficulty.',
      'Different input groups are always kept separate rather than merged into one leaderboard.',
      'Each group keeps up to 20 recent valid attempts alongside an independent personal best. Legacy v1 imports are marked as unverified.',
    ],
    limitsTitle: 'Device accuracy limitations',
    limitsBody:
      'Screen resolution, touch or mouse sampling rate, browser latency, and clock stability vary across devices. Scores are best used to track your own progress on the same device and input method.',
    privacyTitle: 'Privacy',
    privacyItems: [
      'No sign-up, no personal data collection, and no uploading of strokes or results to any server.',
      'All records stay strictly in your browser’s local storage (or session memory when storage is blocked).',
      'You can inspect and delete individual groups or all history anytime on the Personal Records page.',
    ],
    viewRecords: 'View records',
    backHome: 'Back to home',
    tryPrefix: 'Try',
  },
  games: {
    'perfect-circle': {
      title: 'Perfect Circle',
      shortDescription: 'Draw one closed stroke around the dot to measure roundness and gap.',
      seoTitle: 'Draw a Circle Accuracy Test — Almost100',
      seoDescription:
        'Draw a single closed circle around the center dot. Measures RMS radius deviation per 1° bucket and endpoint gap. Only zero error earns 100.00%.',
      instructionsTitle: 'How to play Perfect Circle',
      instructions: [
        'Start a valid distance away from the center dot and draw one continuous closed loop around it.',
        'Keep one unbroken stroke until you release. The endpoints are never auto-connected.',
        'After release, view the reference circle and the spot with the largest deviation.',
      ],
      scoringTitle: 'How scoring works',
      scoringSummary:
        'Samples one representative point per 1° angular bucket to compute RMS radius deviation (D) combined with endpoint gap (C).',
      scoringFormula: 'E = 0.8 × D + 0.2 × C · S = R · Score = 100 × max(0, 1 − E / S)',
      scoringExamples: [
        { label: 'D = 10, C = 20, R = 250', detail: 'E = 12 → 95.20%' },
        { label: 'Every point at exact R & closed', detail: 'E = 0 → 100.00%' },
      ],
      deviceLimitsTitle: 'Device limitations',
      deviceLimits: [
        'Requires mouse, touch, or stylus drawing input on the canvas.',
        'Sampling rate varies by device and may affect how many points are captured during a fast stroke.',
      ],
      relatedGameIds: ['find-center', 'perfect-line'],
      ruleExplanation:
        'Scored by shape (RMS radius deviation across 1° angular buckets) plus the gap between start and end points.',
    },
    'find-center': {
      title: 'Find the Center',
      shortDescription: 'Place the crosshair on the exact center of a blank circle.',
      seoTitle: 'Find the Center of a Circle Game — Almost100',
      seoDescription:
        'Estimate the exact center of a circle on a 1,000 × 1,000 coordinate grid. See horizontal and vertical offset and challenge friends with the same seed.',
      instructionsTitle: 'How to play Find the Center',
      instructions: [
        'Study the unmarked circle generated from the round seed.',
        'Drag the crosshair (or nudge 1 unit with arrow keys) and release or press Enter to lock it in.',
        'Inspect your guess alongside the true center and horizontal/vertical offset.',
      ],
      scoringTitle: 'How scoring works',
      scoringSummary:
        'Centers lie on an integer 0–1,000 grid. Error is the Euclidean distance from your guess to the true center.',
      scoringFormula: 'E = √(dx² + dy²) · S = R · Score = 100 × max(0, 1 − E / S)',
      scoringExamples: [
        { label: 'Offset 3 horizontal, 4 vertical (R = 250)', detail: 'E = 5 → 98.00%' },
        { label: 'dx = 0, dy = 0', detail: 'E = 0 → 100.00%' },
      ],
      deviceLimitsTitle: 'Device limitations',
      deviceLimits: [
        'Keyboard records are stored separately from mouse and touch records.',
        'Small screens scale the visual circle down while preserving the 1,000 × 1,000 logical grid.',
      ],
      relatedGameIds: ['perfect-circle', 'split-in-half'],
      ruleExplanation:
        'Scored by Euclidean distance from your chosen point to the true center on a normalized 1,000 × 1,000 grid.',
    },
    'perfect-second': {
      title: '10-Second Timer',
      shortDescription: 'Start and stop at exactly 10.000 seconds with the clock hidden.',
      seoTitle: '10 Second Timer Challenge — Almost100',
      seoDescription:
        'Start and stop at exactly 10.000 seconds without seeing the timer. Track whether you tend to tap early or late.',
      instructionsTitle: 'How to play 10-Second Timer',
      instructions: [
        'Press Start (or Space/Enter) to begin the hidden timer.',
        'Count 10 seconds in your head and trigger the same input again to stop.',
        'Review whether you stopped early or late in milliseconds.',
      ],
      scoringTitle: 'How scoring works',
      scoringSummary:
        'Measured as the difference between two performance.now() timestamps in milliseconds.',
      scoringFormula: 'E = |measured ms − 10,000| · S = 10,000 ms',
      scoringExamples: [
        { label: '9,963 ms or 10,037 ms', detail: 'E = 37 ms → 99.63%' },
        { label: 'Exact 10,000 ms', detail: 'E = 0 → 100.00%' },
      ],
      deviceLimitsTitle: 'Device limitations',
      deviceLimits: [
        'Browser timer resolution and input latency differ slightly across devices.',
        'Switching tabs or losing window focus cancels the round automatically.',
      ],
      relatedGameIds: ['invisible-ball', 'perfect-fill'],
      ruleExplanation:
        'Scored by absolute time deviation from 10,000 ms (10 seconds) using the browser’s high-resolution clock.',
    },
    'split-in-half': {
      title: 'Split in Half',
      shortDescription: 'Draw one straight line to divide a shape into two equal areas.',
      seoTitle: 'Split a Shape in Half Game — Almost100',
      seoDescription:
        'Cut a rectangle or convex polygon with a single straight line into two equal halves. Computed with exact rational area math.',
      instructionsTitle: 'How to play Split in Half',
      instructions: [
        'Look at the convex polygon displayed on the stage.',
        'Drag a straight line across the shape so both sides have positive area.',
        'Check the exact percentage split right after release.',
      ],
      scoringTitle: 'How scoring works',
      scoringSummary:
        'Splits the polygon into two half-planes and computes exact areas with the shoelace formula.',
      scoringFormula: 'E = |A − B| · S = A + B',
      scoringExamples: [
        { label: '49.8% / 50.2%', detail: 'E = 0.4 → 99.60%' },
        { label: '50.0% / 50.0%', detail: 'E = 0 → 100.00%' },
      ],
      deviceLimitsTitle: 'Device limitations',
      deviceLimits: [
        'Very small touch screens make placing the two cut endpoints slightly trickier than desktop.',
      ],
      relatedGameIds: ['find-center', 'perfect-angle'],
      ruleExplanation:
        'Cuts the convex polygon using exact rational math and scores |A − B| relative to total area A + B.',
    },
    'perfect-line': {
      title: 'Perfect Line',
      shortDescription: 'Connect point A to point B with the straightest freehand stroke.',
      seoTitle: 'Draw a Straight Line Test — Almost100',
      seoDescription:
        'Connect two points freehand and measure RMS perpendicular deviation across 101 resampled points plus endpoint error.',
      instructionsTitle: 'How to play Perfect Line',
      instructions: [
        'Start your pointer inside the A start zone.',
        'Draw one straight continuous stroke toward the B end zone and release.',
        'Compare your stroke with the ideal AB segment.',
      ],
      scoringTitle: 'How scoring works',
      scoringSummary:
        'Resamples 101 evenly spaced points along your stroke, computing RMS perpendicular distance (D) plus average endpoint offset.',
      scoringFormula: 'E = D + (dA + dB) / 2 · S = |AB|',
      scoringExamples: [
        { label: 'E = 5, length AB = 500', detail: 'Score = 99.00%' },
        { label: 'Collinear & exact A, B', detail: 'E = 0 → 100.00%' },
      ],
      deviceLimitsTitle: 'Device limitations',
      deviceLimits: [
        'Requires continuous pointer drawing input via mouse, touch, or stylus.',
      ],
      relatedGameIds: ['perfect-circle', 'perfect-angle'],
      ruleExplanation:
        'Resamples 101 points from A to B and scores RMS perpendicular deviation plus average endpoint offset over |AB|.',
    },
    'perfect-angle': {
      title: 'Perfect Angle',
      shortDescription: 'Rotate the second ray to hit the target angle between 15° and 165°.',
      seoTitle: 'Estimate the Angle Game — Almost100',
      seoDescription:
        'Drag a ray to construct the requested angle with 0.1° precision and visualize your angular deviation arc.',
      instructionsTitle: 'How to play Perfect Angle',
      instructions: [
        'Read the target angle displayed on screen (15°–165°).',
        'Drag the movable ray or nudge it by 0.1° using keyboard controls.',
        'Submit to see the exact deviation arc against the target angle.',
      ],
      scoringTitle: 'How scoring works',
      scoringSummary:
        'Error is measured in tenths of a degree relative to a 180° scale (1,800 tenths).',
      scoringFormula: 'E = |selected° − target°| × 10 · S = 1,800',
      scoringExamples: [
        { label: '87.3° vs 90.0°', detail: 'E = 27 → 98.50%' },
        { label: 'Exact target angle', detail: 'E = 0 → 100.00%' },
      ],
      deviceLimitsTitle: 'Device limitations',
      deviceLimits: [
        'Keyboard nudging provides steadier 0.1° adjustments on compact screens.',
      ],
      relatedGameIds: ['split-in-half', 'perfect-line'],
      ruleExplanation:
        'Scored by absolute deviation in tenths of a degree (0.1°) from a target angle between 15° and 165°.',
    },
    'invisible-ball': {
      title: 'Invisible Ball',
      shortDescription: 'Stop the hidden ball the instant it reaches the finish line.',
      seoTitle: 'Invisible Ball Timing Game — Almost100',
      seoDescription:
        'Track a moving ball as it disappears behind a cover and stop it right when its center crosses the target line.',
      instructionsTitle: 'How to play Invisible Ball',
      instructions: [
        'Start the round to watch the ball roll steadily toward the cover.',
        'Keep the ball’s speed in your head after it disappears behind the cover.',
        'Stop the ball the exact moment its center reaches the finish line.',
      ],
      scoringTitle: 'How scoring works',
      scoringSummary:
        'Compares elapsed hidden time against the exact target duration T (800–2,500 ms).',
      scoringFormula: 'E = |actualHiddenMs − T| · S = T',
      scoringExamples: [
        { label: 'T = 2,000 ms, 100 ms early', detail: 'E = 100 ms → 95.00%' },
        { label: 'Exact time T', detail: 'E = 0 → 100.00%' },
      ],
      deviceLimitsTitle: 'Device limitations',
      deviceLimits: [
        'Hiding the tab or waiting past the timeout cancels the round automatically.',
      ],
      relatedGameIds: ['perfect-second', 'perfect-fill'],
      ruleExplanation:
        'Scored by absolute timing error after the ball enters the cover compared to target duration T (800–2,500 ms).',
    },
    'perfect-fill': {
      title: 'Perfect Fill',
      shortDescription: 'Hold to pour and release right at the target volume across 4 vessels.',
      seoTitle: 'Perfect Fill Volume Game — Almost100',
      seoDescription:
        'Hold to pour liquid into four different vessel shapes and release right at the target volume (200–800 out of 1,000).',
      instructionsTitle: 'How to play Perfect Fill',
      instructions: [
        'Check the vessel shape and target volume (200–800 out of 1,000).',
        'Hold mouse, touch, or Space to pour; release to stop.',
        'Remember that narrow-neck and hourglass vessels fill at non-linear heights.',
      ],
      scoringTitle: 'How scoring works',
      scoringSummary:
        'Adds 1 volume unit every 10 ms up to 1,000. Filling completely locks the round automatically.',
      scoringFormula: 'E = |poured volume − target| · S = 1,000',
      scoringExamples: [
        { label: '643 instead of 650', detail: 'E = 7 → 99.30%' },
        { label: 'Exact target volume', detail: 'E = 0 → 100.00%' },
      ],
      deviceLimitsTitle: 'Device limitations',
      deviceLimits: [
        'Press/release latency can differ by a few milliseconds between keyboards and touch screens.',
      ],
      relatedGameIds: ['perfect-second', 'invisible-ball'],
      ruleExplanation:
        'Scored by absolute volume error on a 1,000-unit scale (10 ms/unit), mapped to height by each vessel’s cumulative cross-section.',
    },
    'color-match': {
      title: 'Color Match',
      shortDescription: 'Tune three RGB sliders (0–255) to match the flat sRGB swatch.',
      seoTitle: 'RGB Color Match Game — Almost100',
      seoDescription:
        'Adjust red, green, and blue sliders (0–255) to match a flat sRGB target swatch. Entertainment RGB challenge, not a medical vision test.',
      instructionsTitle: 'How to play Color Match',
      instructions: [
        'Compare the flat target sRGB swatch (codes remain hidden during play).',
        'Adjust the three RGB sliders (0–255) until both swatches match as closely as possible.',
        'Confirm to reveal both HEX/RGB codes and the exact per-channel difference.',
      ],
      scoringTitle: 'How scoring works',
      scoringSummary:
        'Error is the Euclidean distance between integer RGB triplets relative to the maximum distance 255√3.',
      scoringFormula: 'E = √(dR² + dG² + dB²) · S = 255√3',
      scoringExamples: [
        { label: 'Black (0,0,0) vs White (255,255,255)', detail: '0.00%' },
        { label: 'Exact match on all 3 channels', detail: 'E = 0 → 100.00%' },
      ],
      deviceLimitsTitle: 'Device limitations',
      deviceLimits: [
        'This is an entertainment RGB matching game, not a medical vision test.',
        'Screen brightness and color calibration directly affect perceived color.',
      ],
      relatedGameIds: ['same-size', 'find-center'],
      ruleExplanation:
        'Scored by Euclidean distance in integer RGB space (0–255) relative to 255√3. Entertainment only, not a medical vision test.',
    },
    'same-size': {
      title: 'Same Size',
      shortDescription: 'Memorize a circle for 2 seconds, then rebuild its exact radius.',
      seoTitle: 'Same Size Memory Game — Almost100',
      seoDescription:
        'Study a circle for 2 seconds and recreate its exact integer radius (80–400) from memory.',
      instructionsTitle: 'How to play Same Size',
      instructions: [
        'Start the round to view the target circle for exactly 2 seconds.',
        'Once it disappears, drag the slider or use arrow keys to adjust your radius (80–400).',
        'Submit to overlay both circles and measure the radius difference.',
      ],
      scoringTitle: 'How scoring works',
      scoringSummary:
        'Error is the absolute difference between your selected radius and the target radius.',
      scoringFormula: 'E = |selected R − target R| · S = target R',
      scoringExamples: [
        { label: 'Selected 210 vs target 200', detail: 'E = 10 → 95.00%' },
        { label: 'Exact 200', detail: 'E = 0 → 100.00%' },
      ],
      deviceLimitsTitle: 'Device limitations',
      deviceLimits: [
        'Resizing the viewport or hiding the tab mid-round cancels the attempt for fairness.',
      ],
      relatedGameIds: ['color-match', 'perfect-circle'],
      ruleExplanation:
        'Memorize the circle for 2 seconds, then adjust an integer radius (80–400) from memory; scored by radius difference vs target radius.',
    },
  },
});
