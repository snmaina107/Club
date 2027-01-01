import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coffee,
  ConciergeBell,
  Info,
  LineChart,
  ShieldCheck,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import { STAFF_ROLES, STAFF_ROLE_META, StaffRole } from '../domain/models';
import { formatMoney } from '../domain/money';

export function BundledImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-surface-high to-surface-low text-muted ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="flex flex-col items-center gap-1.5 px-3 text-center">
          <UtensilsCrossed className="h-6 w-6 text-brass/70" />
          {fallbackTitle && <span className="text-xs font-medium">{fallbackTitle}</span>}
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}

export type PillTone = 'brass' | 'terracotta' | 'emerald' | 'amber' | 'rose' | 'info' | 'neutral';

const PILL_TONE_CLASSES: Record<PillTone, string> = {
  brass: 'bg-brass-soft text-brass border-brass/30',
  terracotta: 'bg-terracotta-soft text-terracotta border-terracotta/30',
  emerald: 'bg-emerald-soft text-emerald-ok border-emerald-ok/30',
  amber: 'bg-warn-soft text-warn-amber border-warn-amber/30',
  rose: 'bg-error-soft text-error-rose border-error-rose/30',
  info: 'bg-info-soft text-info-slate border-info-slate/30',
  neutral: 'bg-surface-high text-muted border-outline-subtle',
};

export function StatusPill({
  text,
  tone = 'neutral',
  icon,
  className = '',
}: {
  text: string;
  tone?: PillTone;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none whitespace-nowrap shrink-0 ${PILL_TONE_CLASSES[tone]} ${className}`}
    >
      {icon}
      <span className="truncate">{text}</span>
    </span>
  );
}

export function SandboxBannerChip({ className = '' }: { className?: string }) {
  return (
    <span className={`text-xs font-medium text-warn-amber whitespace-nowrap shrink-0 ${className}`}>
      Demo checkout mode
    </span>
  );
}

function RoleIcon({ role, className = 'h-4 w-4' }: { role: StaffRole; className?: string }) {
  switch (role) {
    case StaffRole.GUEST:
      return <UtensilsCrossed className={className} />;
    case StaffRole.SECURITY:
      return <ShieldCheck className={className} />;
    case StaffRole.WAITER:
      return <ConciergeBell className={className} />;
    case StaffRole.BAR_KITCHEN:
      return <Coffee className={className} />;
    case StaffRole.MANAGER:
      return <LineChart className={className} />;
    case StaffRole.FINANCE:
      return <Wallet className={className} />;
  }
}

export function StaffRoleSwitcherBar({
  activeRole,
  onSelectRole,
}: {
  activeRole: StaffRole;
  onSelectRole: (role: StaffRole) => void;
}) {
  const staffOnly = STAFF_ROLES.filter((r) => r !== StaffRole.GUEST);
  return (
    <div
      className="flex gap-2 overflow-x-auto pb-1 scrollbar-none"
      role="tablist"
      aria-label="Staff role switcher"
    >
      {staffOnly.map((role) => {
        const selected = role === activeRole;
        const meta = STAFF_ROLE_META[role];
        return (
          <button
            key={role}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onSelectRole(role)}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-3.5 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selected
                ? 'border-brass/60 bg-brass-soft font-semibold text-brass'
                : 'border-outline-subtle bg-surface-low font-medium text-muted hover:text-ivory hover:border-outline'
            }`}
          >
            <RoleIcon role={role} className="h-4 w-4 shrink-0" />
            <span>{meta.displayName}</span>
          </button>
        );
      })}
    </div>
  );
}

export function MinSpendProgressBar({
  earnedMinor,
  targetMinor,
  depositPaidMinor,
}: {
  earnedMinor: number;
  targetMinor: number;
  depositPaidMinor: number;
}) {
  const safeTarget = Math.max(1, targetMinor);
  const progress = Math.min(100, Math.max(0, (earnedMinor / safeTarget) * 100));
  const remaining = Math.max(0, targetMinor - earnedMinor);
  const met = earnedMinor >= targetMinor && targetMinor > 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Minimum spend progress</p>
          <p
            className={`font-mono text-base font-semibold tabular-nums ${
              met ? 'text-emerald-ok' : 'text-ivory'
            }`}
          >
            {formatMoney(earnedMinor)}{' '}
            <span className="text-muted font-normal">/ {formatMoney(targetMinor)}</span>
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
            met ? 'text-emerald-ok' : 'text-brass'
          }`}
        >
          {met ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
          {met ? 'Minimum met' : `${formatMoney(remaining)} remaining`}
        </span>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-highest">
        <div
          className={`h-full rounded-full transition-all duration-300 ease-out ${
            met
              ? 'bg-emerald-ok'
              : 'bg-gradient-to-r from-terracotta to-brass'
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>

      {depositPaidMinor > 0 && (
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <Info className="h-3.5 w-3.5 shrink-0" />
          <span>
            {formatMoney(depositPaidMinor)} deposit held separately and credited toward your final
            bill.
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Deterministic 19×19 QR-style matrix derived from the opaque entry pass token.
 */
export function QrPassMatrix({
  token,
  size = 112,
  className = '',
}: {
  token: string;
  size?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const innerSize = size - 16;
    canvas.width = innerSize * dpr;
    canvas.height = innerSize * dpr;
    canvas.style.width = `${innerSize}px`;
    canvas.style.height = `${innerSize}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const grid = 19;
    const cell = innerSize / grid;
    const ivory = '#F5EFE6';
    const ink = '#141210';

    ctx.fillStyle = ivory;
    ctx.fillRect(0, 0, innerSize, innerSize);

    const drawFinder = (gx: number, gy: number) => {
      ctx.fillStyle = ink;
      ctx.fillRect(gx * cell, gy * cell, cell * 5, cell * 5);
      ctx.fillStyle = ivory;
      ctx.fillRect((gx + 1) * cell, (gy + 1) * cell, cell * 3, cell * 3);
      ctx.fillStyle = ink;
      ctx.fillRect((gx + 2) * cell, (gy + 2) * cell, cell, cell);
    };

    drawFinder(0, 0);
    drawFinder(grid - 5, 0);
    drawFinder(0, grid - 5);

    let hash = 0;
    for (let i = 0; i < token.length; i++) {
      hash = (Math.imul(31, hash) + token.charCodeAt(i)) | 0;
    }

    ctx.fillStyle = ink;
    for (let y = 0; y < grid; y++) {
      for (let x = 0; x < grid; x++) {
        const inTopLeft = x < 6 && y < 6;
        const inTopRight = x >= grid - 6 && y < 6;
        const inBottomLeft = x < 6 && y >= grid - 6;
        if (inTopLeft || inTopRight || inBottomLeft) continue;

        const charVal = token.length > 0 ? token.charCodeAt((x * 7 + y * 13) % token.length) : 88;
        hash = (Math.imul(hash, 31) + charVal + x * 17 + y * 29) | 0;
        if (Math.abs(hash) % 3 === 0 || (x === Math.floor(grid / 2) && y % 2 === 0)) {
          ctx.fillRect(x * cell + 0.4, y * cell + 0.4, cell - 0.8, cell - 0.8);
        }
      }
    }
  }, [token, size]);

  return (
    <div
      className={`inline-flex items-center justify-center rounded-xl border border-brass/70 bg-ivory p-1.5 shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-label={`Digital entry pass QR code for ${token}`}
      role="img"
    >
      <canvas ref={canvasRef} />
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  trailing,
  className = '',
}: {
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap items-end justify-between gap-3 ${className}`}>
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-2xl sm:text-[28px] font-semibold leading-tight text-ivory">
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {trailing && <div className="shrink-0">{trailing}</div>}
    </div>
  );
}

export function EmptyStateCard({
  icon,
  title,
  subtitle,
  action,
  className = '',
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center gap-2.5 rounded-2xl border border-outline-subtle bg-surface-low px-6 py-10 text-center ${className}`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brass-soft text-brass">
        {icon}
      </div>
      <p className="text-base font-semibold text-ivory">{title}</p>
      <p className="max-w-md text-sm text-muted">{subtitle}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function formatElapsed(fromMillis: number, nowMillis: number): string {
  const diffSec = Math.max(0, Math.floor((nowMillis - fromMillis) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins >= 60) return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  return `${mins}m ${secs.toString().padStart(2, '0')}s`;
}

export function formatCountdown(untilMillis: number, nowMillis: number): string {
  const remSec = Math.max(0, Math.floor((untilMillis - nowMillis) / 1000));
  const mins = Math.floor(remSec / 60);
  const secs = remSec % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function formatClock(millis: number, withSeconds = false): string {
  const d = new Date(millis);
  const hh = d.getHours().toString().padStart(2, '0');
  const mm = d.getMinutes().toString().padStart(2, '0');
  if (!withSeconds) return `${hh}:${mm}`;
  const ss = d.getSeconds().toString().padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function ModalShell({
  onClose,
  children,
  variant = 'dialog',
  maxWidth = 'max-w-lg',
}: {
  onClose: () => void;
  children: React.ReactNode;
  variant?: 'dialog' | 'sheet' | 'drawer';
  maxWidth?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  if (variant === 'drawer') {
    return (
      <div
        className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-[2px]"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
      >
        <div className="relative flex h-full w-full max-w-[460px] flex-col border-l border-outline-subtle bg-obsidian text-ivory shadow-2xl">
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-black/70 backdrop-blur-[2px] ${
        variant === 'sheet' ? 'items-end sm:items-center sm:p-4' : 'items-center p-4'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`relative w-full ${maxWidth} max-h-[92vh] overflow-y-auto border border-outline-subtle bg-surface-mid text-ivory shadow-2xl ${
          variant === 'sheet'
            ? 'rounded-t-[24px] sm:rounded-2xl p-5 sm:p-6 pb-8'
            : 'rounded-2xl p-5 sm:p-6'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-high hover:text-ivory cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
        {children}
      </div>
    </div>
  );
}
