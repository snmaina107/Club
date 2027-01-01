import React, { useEffect, useState } from 'react';
import { ClipboardList, LineChart } from 'lucide-react';
import { StaffRole } from '../domain/models';
import { TableFlowController } from '../hooks/useTableFlow';
import { StaffRoleSwitcherBar } from '../components/SharedComponents';
import { StaffOpsScreen } from './StaffOpsScreen';
import { ManagerScreen } from './ManagerScreen';

export function StaffConsoleScreen({ controller }: { controller: TableFlowController }) {
  const { uiState, selectRole } = controller;
  const [section, setSection] = useState<'ops' | 'manager'>(() =>
    uiState.activeRole === StaffRole.MANAGER || uiState.activeRole === StaffRole.FINANCE
      ? 'ops'
      : 'ops'
  );

  useEffect(() => {
    if (
      uiState.activeRole !== StaffRole.MANAGER &&
      uiState.activeRole !== StaffRole.FINANCE &&
      section === 'manager'
    ) {
      setSection('ops');
    }
  }, [uiState.activeRole, section]);

  const canViewManager =
    uiState.activeRole === StaffRole.MANAGER || uiState.activeRole === StaffRole.FINANCE;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-8">
      <div className="flex flex-col gap-4 rounded-2xl border border-outline-subtle bg-obsidian p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-ivory">
              Staff Console
            </h1>
            <p className="mt-0.5 text-xs text-muted">
              Role-scoped venue operations, security check-in, spend ledgers, and analytics.
            </p>
          </div>

          <div className="flex gap-1 rounded-xl border border-outline-subtle bg-surface-low p-1">
            <button
              type="button"
              onClick={() => setSection('ops')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                section === 'ops'
                  ? 'bg-brass-soft text-brass border border-brass/50'
                  : 'text-muted hover:text-ivory border border-transparent'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>Operations</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!canViewManager) selectRole(StaffRole.MANAGER);
                setSection('manager');
              }}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                section === 'manager'
                  ? 'bg-brass-soft text-brass border border-brass/50'
                  : 'text-muted hover:text-ivory border border-transparent'
              }`}
            >
              <LineChart className="h-3.5 w-3.5" />
              <span>Manager &amp; KPIs</span>
            </button>
          </div>
        </div>

        <StaffRoleSwitcherBar
          activeRole={uiState.activeRole}
          onSelectRole={(role) => selectRole(role)}
        />
      </div>

      {section === 'ops' ? (
        <StaffOpsScreen controller={controller} />
      ) : (
        <ManagerScreen controller={controller} />
      )}
    </div>
  );
}
