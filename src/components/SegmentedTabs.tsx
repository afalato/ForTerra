// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  badge?: string | number;
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

interface SegmentedTabsProps<T extends string = string> {
  tabs: TabOption<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  className?: string;
  size?: 'sm' | 'md';
}

export function SegmentedTabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  className = '',
  size = 'md'
}: SegmentedTabsProps<T>) {
  const minHeight = size === 'sm' ? 'min-h-[38px] py-1 text-xs' : 'min-h-[42px] py-1.5 text-xs sm:text-sm';
  const hasManyTabs = tabs.length >= 4;

  const mobileLayoutClass =
    tabs.length === 2
      ? 'grid grid-cols-2 sm:inline-flex'
      : tabs.length === 3
      ? 'grid grid-cols-3 sm:inline-flex'
      : 'flex flex-wrap sm:inline-flex sm:flex-nowrap';

  return (
    <div className={`w-full ${className}`}>
      <div
        className={`${mobileLayoutClass} items-stretch sm:items-center p-1 bg-[#EFECE4] border border-[#D8D4C8] rounded-[12px] gap-1 w-full sm:w-auto`}
        role="tablist"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              className={`${
                hasManyTabs ? 'flex-1 basis-[calc(50%-0.25rem)] sm:flex-initial sm:basis-auto' : 'sm:flex-initial'
              } ${minHeight} px-2.5 sm:px-4 rounded-[9px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer select-none leading-tight text-center ${
                isActive
                  ? 'bg-[#244235] text-white font-semibold shadow-2xs'
                  : 'text-[#57534E] font-medium hover:text-[#1C1917] hover:bg-white/75'
              }`}
            >
              {Icon && (
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#E8CFA8]' : 'text-[#57534E]'}`}
                  strokeWidth={isActive ? 2.1 : 1.75}
                />
              )}
              <span className="truncate">{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums font-bold leading-none shrink-0 ${
                    isActive
                      ? 'bg-[#C98B3C] text-[#1C1917]'
                      : 'bg-white/95 text-[#57534E] border border-[#D8D4C8]'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
