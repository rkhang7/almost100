'use client';

import type { RefObject } from 'react';
import styles from './FindCenterGame.module.css';

export interface CenterInspectionToolbarProps {
  readonly showOverlays: boolean;
  readonly onToggleOverlays: () => void;
  readonly magnifierOpen: boolean;
  readonly onToggleMagnifier: () => void;
  readonly expandedOpen: boolean;
  readonly onOpenExpanded: () => void;
  readonly expandedTriggerRef?: RefObject<HTMLButtonElement | null>;
}

/**
 * Compact secondary toolbar for inspecting a completed Find the Center result.
 * Matches G01 visual language and never affects scoring, history, or gameplay.
 */
export function CenterInspectionToolbar({
  showOverlays,
  onToggleOverlays,
  magnifierOpen,
  onToggleMagnifier,
  expandedOpen,
  onOpenExpanded,
  expandedTriggerRef,
}: CenterInspectionToolbarProps) {
  return (
    <div
      className={styles.inspectionToolbar}
      role="group"
      aria-label="Công cụ phân tích vị trí tâm"
      data-testid="center-inspection-toolbar"
    >
      <button
        type="button"
        className={`${styles.inspectBtn} ${showOverlays ? styles.inspectBtnActive : ''}`}
        aria-pressed={showOverlays}
        data-testid="center-overlay-toggle"
        onClick={onToggleOverlays}
      >
        {showOverlays ? 'Ẩn gợi ý' : 'Hiện gợi ý'}
      </button>

      <button
        type="button"
        className={`${styles.inspectBtn} ${magnifierOpen ? styles.inspectBtnActive : ''}`}
        aria-pressed={magnifierOpen}
        aria-expanded={magnifierOpen}
        data-testid="center-magnifier-toggle"
        onClick={onToggleMagnifier}
      >
        Xem cận cảnh
      </button>

      <button
        ref={expandedTriggerRef}
        type="button"
        className={styles.inspectBtn}
        aria-haspopup="dialog"
        aria-expanded={expandedOpen}
        data-testid="center-expand-btn"
        onClick={onOpenExpanded}
      >
        Xem lớn
      </button>
    </div>
  );
}
