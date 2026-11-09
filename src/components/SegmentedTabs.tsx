import React from 'react';

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  badge?: string | number;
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
  const minHeight = size === 'sm' ? 'min-h-[36px] py-1 text-xs' : 'min-h-[40px] py-1.5 text-xs sm:text-sm';

  return (
    <div className={`w-full overflow-x-auto no-scrollbar ${className}`}>
      <div
        className="flex items-center p-1 bg-stone-200/75 border border-[#D6D3C9] rounded-xl gap-1 min-w-full sm:min-w-0 sm:inline-flex"
        role="tablist"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              className={`flex-1 sm:flex-initial ${minHeight} px-2.5 sm:px-4 rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer select-none ${
                isActive
                  ? 'bg-[#1E3F30] text-white font-bold shadow-xs'
                  : 'text-stone-700 font-medium hover:text-stone-950 hover:bg-white/60'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums font-bold leading-none ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-stone-300/80 text-stone-700'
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
