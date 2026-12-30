'use client';

import type { RefObject } from 'react';
import styles from './PerfectCircleGame.module.css';

export interface CircleInspectionToolbarProps {
  readonly showOverlays: boolean;
  readonly onToggleOverlays: () => void;
  readonly magnifierOpen: boolean;
  readonly onToggleMagnifier: () => void;
  readonly expandedOpen: boolean;
  readonly onOpenExpanded: () => void;
  readonly expandedTriggerRef?: RefObject<HTMLButtonElement | null>;
}

/**
 * Compact secondary toolbar for inspecting a completed Perfect Circle result.
 * Never affects scoring, history, or active gameplay.
 */
export function CircleInspectionToolbar({
  showOverlays,
  onToggleOverlays,
  magnifierOpen,
  onToggleMagnifier,
  expandedOpen,
  onOpenExpanded,
  expandedTriggerRef,
}: CircleInspectionToolbarProps) {
  return (
    <div
      className={styles.inspectionToolbar}
      role="group"
      aria-label="Công cụ phân tích vòng tròn"
      data-testid="circle-inspection-toolbar"
    >
      <button
        type="button"
        className={`${styles.inspectBtn} ${showOverlays ? styles.inspectBtnActive : ''}`}
        aria-pressed={showOverlays}
        data-testid="circle-overlay-toggle"
        onClick={onToggleOverlays}
      >
        {showOverlays ? 'Ẩn gợi ý' : 'Hiện gợi ý'}
      </button>

      <button
        type="button"
        className={`${styles.inspectBtn} ${magnifierOpen ? styles.inspectBtnActive : ''}`}
        aria-pressed={magnifierOpen}
        aria-expanded={magnifierOpen}
        data-testid="circle-magnifier-toggle"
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
        data-testid="circle-expand-btn"
        onClick={onOpenExpanded}
      >
        Xem lớn
      </button>
    </div>
  );
}
