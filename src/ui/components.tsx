import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

/** Einfache Strich-Icons (eigene Zeichnung, keine fremde Icon-Bibliothek). */
const ICON_PATHS = {
  today:
    'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  preview: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2',
  tasks: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  stats: 'M5 20V10M12 20V4M19 20v-7',
  settings:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  chevron: 'M9 6l6 6-6 6',
  close: 'M6 6l12 12M18 6L6 18',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  warn: 'M12 3l10 18H2L12 3zM12 10v5M12 18v.5',
  sync: 'M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5v.5',
} as const;

export type IconName = keyof typeof ICON_PATHS;

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      class="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

/**
 * Erledigt-Zeichen im Stil des App-Icons: Kobaltblaue Kachel, weißer Kreispfeil
 * (Wiederholung) und neon-grüner Haken. Geometrie aus branding/app-icon.svg.
 */
export function RedoCheckMark({ size = 48 }: { size?: number }) {
  return (
    <svg
      class="redo-mark"
      width={size}
      height={size}
      viewBox="0 0 512 512"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="256" cy="256" r="244" class="redo-mark__disc" />
      <path
        d="M379 352A154 154 0 1 1 379 160"
        fill="none"
        stroke="#fff"
        stroke-width="42"
        stroke-linecap="round"
      />
      <path
        d="M345 163L404 190L400 125Z"
        fill="#fff"
        stroke="#fff"
        stroke-width="12"
        stroke-linejoin="round"
      />
      <path
        d="M194 260L240 306L322 218"
        fill="none"
        class="redo-mark__tick"
        stroke-width="40"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ComponentChildren;
  footer?: ComponentChildren;
  wide?: boolean;
}

/** Modaler Dialog auf Basis des nativen <dialog>-Elements (Fokusführung, Escape). */
export function Dialog({ open, title, onClose, children, footer, wide }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      class={`dialog${wide ? ' dialog--wide' : ''}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {open && (
        <div class="dialog__inner">
          <header class="dialog__header">
            <h2>{title}</h2>
            <button type="button" class="icon-button" aria-label="Schließen" onClick={onClose}>
              <Icon name="close" />
            </button>
          </header>
          <div class="dialog__body">{children}</div>
          {footer && <footer class="dialog__footer">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}

interface ConfirmProps {
  open: boolean;
  title: string;
  message: ComponentChildren;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog(props: ConfirmProps) {
  return (
    <Dialog
      open={props.open}
      title={props.title}
      onClose={props.onCancel}
      footer={
        <>
          <button type="button" class="button button--ghost" onClick={props.onCancel}>
            Abbrechen
          </button>
          <button
            type="button"
            class={`button ${props.danger ? 'button--danger' : 'button--primary'}`}
            onClick={props.onConfirm}
          >
            {props.confirmLabel}
          </button>
        </>
      }
    >
      <div class="confirm-message">{props.message}</div>
    </Dialog>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ComponentChildren;
  action?: ComponentChildren;
}) {
  return (
    <div class="empty">
      <img class="empty__mark" src="./icons/app-icon.svg" alt="" width="64" height="64" />
      <p class="empty__title">{title}</p>
      {children && <div class="empty__text">{children}</div>}
      {action}
    </div>
  );
}

/** Ganzzahliges Minutenfeld. */
export function MinutesInput({
  value,
  onValue,
  max,
}: {
  value: string;
  onValue: (value: string) => void;
  max?: number;
}) {
  return (
    <input
      type="number"
      inputMode="numeric"
      min={0}
      max={max}
      step={1}
      value={value}
      onInput={(event) => onValue(event.currentTarget.value)}
    />
  );
}

export function parseWholeNumber(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  return Number(value.trim());
}
