'use client';
/**
 * The FTG kit: every primitive of the UI contract of the `ftg` package (FTG-CLI), drawn with native elements and
 * MP tokens. An app's `src/ftg/ftg.ui.ts` imports them from `@mpfrontend/ui/ftg` and checks them with
 * `satisfies FtgUiContract`. This module never imports ftg: the contract is structural, so the props below are the
 * props the engines pass, and TypeScript in the app proves the fit.
 */
import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';

const cx = (...names: Array<string | false | undefined>) => names.filter(Boolean).join(' ');

type Common = {
  id?: string;
  className?: string;
  disabled?: boolean;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  'aria-label'?: string;
};

// ------------------------------------------------------------------------------------------------------ inputs
export type FtgKitInputProps = Common & {
  type?: string;
  name?: string;
  value?: string | number;
  placeholder?: string;
  inputMode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'email' | 'url';
  autoComplete?: string;
  dir?: 'ltr' | 'rtl' | 'auto';
  maxLength?: number;
  min?: string | number;
  max?: string | number;
  role?: 'combobox';
  'aria-expanded'?: boolean;
  'aria-controls'?: string;
  'aria-autocomplete'?: 'list';
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
  onFocus?: (event: FocusEvent<HTMLInputElement>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  onPaste?: (event: ClipboardEvent<HTMLInputElement>) => void;
};
export function Input({ className, ...props }: FtgKitInputProps) {
  return <input {...props} className={cx('mp-input mp-ftg-control', className)} />;
}

export type FtgKitTextareaProps = Common & {
  name?: string;
  value?: string;
  placeholder?: string;
  rows?: number;
  onChange?: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  onBlur?: (event: FocusEvent<HTMLTextAreaElement>) => void;
};
export function Textarea({ className, ...props }: FtgKitTextareaProps) {
  return <textarea {...props} className={cx('mp-input mp-ftg-textarea', className)} />;
}

const TONES = { default: 'primary', secondary: 'secondary', outline: 'secondary', ghost: 'ghost', link: 'ghost', destructive: 'danger' } as const;
export type FtgKitButtonProps = {
  type?: 'button' | 'submit' | 'reset';
  variant?: 'default' | 'outline' | 'ghost' | 'secondary' | 'destructive' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  disabled?: boolean;
  className?: string;
  title?: string;
  'aria-label'?: string;
  onClick?: () => void;
  children?: ReactNode;
};
export function Button({ variant = 'default', size = 'default', type = 'button', className, children, ...props }: FtgKitButtonProps) {
  return (
    <button {...props} type={type} data-tone={TONES[variant]} data-size={size} className={cx('mp-button mp-ftg-button', className)}>
      {children}
    </button>
  );
}

export function Label({ className, ...props }: { htmlFor?: string; className?: string; children?: ReactNode }) {
  return <label {...props} className={cx('mp-field-label mp-ftg-label', className)} />;
}

export function Switch({ checked, onCheckedChange, className, ...props }: Common & { checked?: boolean; onCheckedChange?: (checked: boolean) => void }) {
  return (
    <button
      {...props}
      type="button"
      role="switch"
      aria-checked={checked === true}
      data-state={checked ? 'checked' : 'unchecked'}
      className={cx('mp-ftg-switch', className)}
      onClick={() => onCheckedChange?.(!checked)}
    >
      <span className="mp-ftg-switch-thumb" aria-hidden="true" />
    </button>
  );
}

// ------------------------------------------------------------------------------------------------------ select
type SelectItemEntry = { value: string; label: ReactNode; disabled?: boolean | undefined };
type SelectState = {
  value?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  disabled?: boolean | undefined;
  items: SelectItemEntry[];
  register: (item: SelectItemEntry) => void;
  unregister: (value: string) => void;
};
const SelectContext = createContext<SelectState | null>(null);

/** A native select: the items declare the options, the trigger draws them. Native keyboard and screen reader support. */
export function Select({ value, onValueChange, disabled, children }: { value?: string; onValueChange?: (value: string) => void; disabled?: boolean; children?: ReactNode }) {
  const [items, setItems] = useState<SelectItemEntry[]>([]);
  // Stable for the life of the select: an item's cleanup must not run because its parent drew again.
  const register = useCallback(
    (item: SelectItemEntry) =>
      setItems((current) => {
        const index = current.findIndex((entry) => entry.value === item.value);
        if (index < 0) return [...current, item];
        const existing = current[index]!;
        if (existing.label === item.label && existing.disabled === item.disabled) return current;
        return current.map((entry, at) => (at === index ? item : entry));
      }),
    [],
  );
  const unregister = useCallback((itemValue: string) => setItems((current) => current.filter((entry) => entry.value !== itemValue)), []);
  return <SelectContext.Provider value={{ value, onValueChange, disabled, items, register, unregister }}>{children}</SelectContext.Provider>;
}
export function SelectTrigger({ children, className, disabled, ...props }: Common & { children?: ReactNode }) {
  const select = useContext(SelectContext);
  // SelectValue may give a placeholder; it is the empty option.
  const placeholder = Children.toArray(children).find(isValidElement) as ReactElement<{ placeholder?: string }> | undefined;
  return (
    <span className="mp-select-wrap relative w-full">
      <select
        {...props}
        value={select?.value ?? ''}
        disabled={disabled || select?.disabled}
        className={cx('mp-select mp-ftg-control', className)}
        onChange={(event) => select?.onValueChange?.(event.target.value)}
      >
        <option value="">{placeholder?.props.placeholder ?? ''}</option>
        {select?.items.map((item) => (
          <option key={item.value} value={item.value} disabled={item.disabled}>
            {typeof item.label === 'string' || typeof item.label === 'number' ? item.label : item.value}
          </option>
        ))}
      </select>
    </span>
  );
}
/** Read by the trigger for its placeholder; renders nothing itself. */
export function SelectValue(props: { placeholder?: string; children?: ReactNode }) {
  void props;
  return null;
}
export function SelectContent({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}
export function SelectItem({ value, disabled, children }: { value: string; disabled?: boolean; children?: ReactNode }) {
  const select = useContext(SelectContext);
  const register = select?.register;
  const unregister = select?.unregister;
  useEffect(() => register?.({ value, label: children, disabled }));
  useEffect(() => () => unregister?.(value), [unregister, value]);
  return null;
}

// ------------------------------------------------------------------------------------------------------- radio
const RadioContext = createContext<{ name: string; value?: string | undefined; onValueChange?: ((value: string) => void) | undefined; disabled?: boolean | undefined }>({ name: '' });
export function RadioGroup({ value, onValueChange, children, className, disabled, ...props }: Common & { value?: string; onValueChange?: (value: string) => void; children?: ReactNode }) {
  const name = useId();
  return (
    <RadioContext.Provider value={{ name, value, onValueChange, disabled }}>
      <div {...props} role="radiogroup" aria-disabled={disabled || undefined} className={cx('mp-ftg-radio-group', className)}>
        {children}
      </div>
    </RadioContext.Provider>
  );
}
export function RadioGroupItem({ value, id }: { value: string; id?: string }) {
  const group = useContext(RadioContext);
  return (
    <input
      type="radio"
      id={id}
      name={group.name}
      value={value}
      disabled={group.disabled}
      checked={group.value === value}
      className="mp-ftg-radio"
      onChange={() => group.onValueChange?.(value)}
    />
  );
}

// -------------------------------------------------------------------------------------------------------- tabs
const TabsContext = createContext<{ base: string; value?: string | undefined; onValueChange?: ((value: string) => void) | undefined }>({ base: '' });
export function Tabs({ value, onValueChange, className, children }: { value?: string; onValueChange?: (value: string) => void; className?: string; children?: ReactNode }) {
  const base = useId();
  return (
    <TabsContext.Provider value={{ base, value, onValueChange }}>
      <div className={cx('mp-ftg-tabs', className)}>{children}</div>
    </TabsContext.Provider>
  );
}
/** Arrow keys move between tabs, Home and End jump to the ends; the reading direction decides which arrow is next. */
function moveTab(event: KeyboardEvent<HTMLDivElement>) {
  const tabs = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const current = tabs.indexOf(event.target as HTMLButtonElement);
  if (current < 0) return;
  const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
  const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : step !== undefined ? (current + step + tabs.length) % tabs.length : undefined;
  if (next === undefined) return;
  event.preventDefault();
  tabs[next]!.focus();
  tabs[next]!.click();
}
export function TabsList({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <div role="tablist" className={cx('mp-ftg-tabs-list', className)} onKeyDown={moveTab}>
      {children}
    </div>
  );
}
export function TabsTrigger({ value, className, children }: { value: string; className?: string; children?: ReactNode }) {
  const tabs = useContext(TabsContext);
  const selected = tabs.value === value;
  return (
    <button
      type="button"
      role="tab"
      id={tabs.base + '-tab-' + value}
      aria-controls={tabs.base + '-panel-' + value}
      aria-selected={selected}
      tabIndex={selected ? 0 : -1}
      data-state={selected ? 'active' : 'inactive'}
      className={cx('mp-ftg-tab', className)}
      onClick={() => tabs.onValueChange?.(value)}
    >
      {children}
    </button>
  );
}
export function TabsContent({ value, className, children }: { value: string; className?: string; children?: ReactNode }) {
  const tabs = useContext(TabsContext);
  if (tabs.value !== value) return null;
  return (
    <div role="tabpanel" id={tabs.base + '-panel-' + value} aria-labelledby={tabs.base + '-tab-' + value} className={cx('mp-ftg-tab-panel', className)}>
      {children}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------------- table
type Cell = { className?: string; style?: CSSProperties; children?: ReactNode };
export function Table({ className, ...props }: Cell) {
  return (
    <div className="mp-table-wrap mp-ftg-table-wrap">
      <table {...props} className={cx('mp-ftg-table', className)} />
    </div>
  );
}
export function TableHeader(props: Cell) {
  return <thead {...props} />;
}
export function TableBody(props: Cell) {
  return <tbody {...props} />;
}
export function TableRow({ className, ...props }: Cell & { 'data-state'?: string }) {
  return <tr {...props} className={cx('mp-ftg-row', className)} />;
}
export function TableHead({ className, ...props }: Cell & { 'aria-sort'?: 'ascending' | 'descending' | 'none'; colSpan?: number }) {
  return <th scope="col" {...props} className={cx('mp-ftg-head', className)} />;
}
export function TableCell({ className, ...props }: Cell & { colSpan?: number }) {
  return <td {...props} className={cx('mp-ftg-cell', className)} />;
}

export function Checkbox({
  checked,
  onCheckedChange,
  ...props
}: {
  id?: string;
  checked?: boolean | 'indeterminate';
  onCheckedChange?: (checked: boolean | 'indeterminate') => void;
  disabled?: boolean;
  'aria-label'?: string;
}) {
  return (
    <input
      {...props}
      type="checkbox"
      className="mp-ftg-checkbox"
      checked={checked === true}
      aria-checked={checked === 'indeterminate' ? 'mixed' : checked === true}
      ref={(element) => {
        if (element) element.indeterminate = checked === 'indeterminate';
      }}
      onChange={(event) => onCheckedChange?.(event.target.checked)}
    />
  );
}

// -------------------------------------------------------------------------------------------------------- menu
const MenuContext = createContext<{ open: boolean; setOpen: (open: boolean) => void; id: string }>({ open: false, setOpen: () => undefined, id: '' });
/** A menu that opens in place: Escape and a click outside close it, and focus returns to the trigger. */
export function DropdownMenu({ children }: { children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return (
    <MenuContext.Provider value={{ open, setOpen, id }}>
      <span
        ref={root}
        className="mp-ftg-menu relative inline-block"
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !open) return;
          event.stopPropagation();
          setOpen(false);
          root.current?.querySelector<HTMLElement>('[aria-haspopup="menu"]')?.focus();
        }}
      >
        {children}
      </span>
    </MenuContext.Provider>
  );
}
export function DropdownMenuTrigger({ children }: { asChild?: boolean; children?: ReactNode }) {
  const menu = useContext(MenuContext);
  const child = Children.only(children);
  if (!isValidElement(child)) return null;
  const element = child as ReactElement<{ onClick?: () => void; 'aria-expanded'?: boolean; 'aria-haspopup'?: string; 'aria-controls'?: string }>;
  return cloneElement(element, { onClick: () => menu.setOpen(!menu.open), 'aria-expanded': menu.open, 'aria-haspopup': 'menu', 'aria-controls': menu.id });
}
/** Up and down arrows move between the items of an open menu. */
function moveItem(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]:not(:disabled)')];
  if (!items.length) return;
  event.preventDefault();
  const current = items.indexOf(document.activeElement as HTMLButtonElement);
  items[(current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]!.focus();
}
export function DropdownMenuContent({ align = 'start', className, children }: { align?: 'start' | 'center' | 'end'; className?: string; children?: ReactNode }) {
  const menu = useContext(MenuContext);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (menu.open) panel.current?.querySelector<HTMLElement>('[role^="menuitem"]:not(:disabled)')?.focus();
  }, [menu.open]);
  if (!menu.open) return null;
  return (
    <div ref={panel} id={menu.id} role="menu" data-align={align} className={cx('mp-ftg-menu-content', className)} onKeyDown={moveItem}>
      {children}
    </div>
  );
}
export function DropdownMenuItem({ onSelect, disabled, variant = 'default', children }: { onSelect?: (event: Event) => void; disabled?: boolean; variant?: 'default' | 'destructive'; children?: ReactNode }) {
  const menu = useContext(MenuContext);
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      data-variant={variant}
      className="mp-ftg-menu-item"
      onClick={() => {
        const event = new Event('select', { cancelable: true });
        onSelect?.(event);
        // As in the usual kits, preventDefault in onSelect keeps the menu open.
        if (!event.defaultPrevented) menu.setOpen(false);
      }}
    >
      {children}
    </button>
  );
}
export function DropdownMenuCheckboxItem({
  checked,
  onCheckedChange,
  onSelect,
  disabled,
  children,
}: {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  onSelect?: (event: Event) => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked === true}
      disabled={disabled}
      className="mp-ftg-menu-item"
      onClick={() => {
        onSelect?.(new Event('select', { cancelable: true }));
        onCheckedChange?.(!checked);
      }}
    >
      <span className="mp-ftg-menu-check" aria-hidden="true" data-checked={checked === true} />
      {children}
    </button>
  );
}
export function DropdownMenuLabel({ children }: { children?: ReactNode }) {
  return <div className="mp-ftg-menu-label">{children}</div>;
}
export function DropdownMenuSeparator(props: Record<string, never>) {
  void props;
  return <hr className="mp-ftg-menu-separator" />;
}

// ----------------------------------------------------------------------------------------------------- display
export function Badge({ variant = 'default', className, children }: { variant?: 'default' | 'secondary' | 'destructive' | 'outline'; className?: string; children?: ReactNode }) {
  return (
    <span data-variant={variant} className={cx('mp-ftg-badge', className)}>
      {children}
    </span>
  );
}
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cx('mp-ftg-skeleton', className)} />;
}

// ------------------------------------------------------------------------------------------------------ dialog
const DialogContext = createContext<{ open: boolean; onOpenChange?: ((open: boolean) => void) | undefined; titleId: string; descriptionId: string }>({ open: false, titleId: '', descriptionId: '' });
export function Dialog({ open, onOpenChange, children }: { open?: boolean; onOpenChange?: (open: boolean) => void; children?: ReactNode }) {
  const titleId = useId();
  const descriptionId = useId();
  return <DialogContext.Provider value={{ open: open === true, onOpenChange, titleId, descriptionId }}>{children}</DialogContext.Provider>;
}
/** A modal native dialog: the browser traps focus and Escape asks to close it. */
export function DialogContent({ className, children }: { className?: string; children?: ReactNode }) {
  const dialog = useContext(DialogContext);
  const element = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = element.current;
    if (!node || !dialog.open || node.open) return;
    if (typeof node.showModal === 'function') node.showModal();
    else node.setAttribute('open', '');
    return () => {
      if (typeof node.close === 'function') node.close();
      else node.removeAttribute('open');
    };
  }, [dialog.open]);
  if (!dialog.open) return null;
  return (
    <dialog
      ref={element}
      aria-labelledby={dialog.titleId}
      aria-describedby={dialog.descriptionId}
      className={cx('mp-dialog mp-ftg-dialog', className)}
      onCancel={(event) => {
        event.preventDefault();
        dialog.onOpenChange?.(false);
      }}
    >
      {children}
    </dialog>
  );
}
export function DialogHeader({ children }: { children?: ReactNode }) {
  return <div className="mp-ftg-dialog-header">{children}</div>;
}
export function DialogTitle({ children }: { children?: ReactNode }) {
  return (
    <h2 id={useContext(DialogContext).titleId} className="mp-ftg-dialog-title">
      {children}
    </h2>
  );
}
export function DialogDescription({ children }: { children?: ReactNode }) {
  return (
    <p id={useContext(DialogContext).descriptionId} className="mp-ftg-dialog-description">
      {children}
    </p>
  );
}
export function DialogFooter({ children }: { children?: ReactNode }) {
  return <div className="mp-ftg-dialog-footer">{children}</div>;
}
