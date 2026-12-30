'use client';

import type { RecordGroupViewModel } from '../../../../lib/records.ts';
import styles from './PersonalRecords.module.css';

export interface RecordGroupSelectorProps {
  readonly gameId: string;
  readonly groups: readonly RecordGroupViewModel[];
  readonly selectedKey: string;
  readonly onSelect: (key: string) => void;
}

export function RecordGroupSelector({
  gameId,
  groups,
  selectedKey,
  onSelect,
}: RecordGroupSelectorProps) {
  if (groups.length === 0) {
    return null;
  }

  if (groups.length === 1) {
    return (
      <div className={styles.groupTabs}>
        <span
          className={styles.groupSinglePill}
          data-testid={`group-label-${gameId}`}
        >
          CÃ¡ch nháº­p: {groups[0].displayLabel}
        </span>
      </div>
    );
  }

  return (
    <div
      className={styles.groupTabs}
      role="tablist"
      aria-label="Chá»n nhÃ³m ká»· lá»¥c theo cÃ¡ch nháº­p"
      data-testid={`group-selector-${gameId}`}
    >
      {groups.map((groupVm) => {
        const isSelected = groupVm.key === selectedKey;
        return (
          <button
            key={groupVm.key}
            type="button"
            role="tab"
            aria-selected={isSelected}
            className={isSelected ? styles.groupTabActive : styles.groupTab}
            data-testid={`group-tab-${gameId}-${groupVm.group.inputType}`}
            onClick={() => onSelect(groupVm.key)}
          >
            {groupVm.displayLabel}
          </button>
        );
      })}
    </div>
  );
}
