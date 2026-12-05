'use client';
// جعبهٔ پیام: دکمه‌های آماده (یک لمس)، «کیبوردِ پاسخ» برای دستِ دستکش‌دار، متنِ آزاد، و فرمان‌های «/» مثلِ «/کد 82-002-00».
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { CornerDownLeft, Keyboard, LibraryBig, Send, Slash, Sparkles, X } from 'lucide-react';
import { cx, useMedia, useUI } from './ui';

export type Cmd = { key: string; word: string; alias: string[]; desc: string; hint?: string; arg?: boolean };
export type Chip = { text: string; label?: string; demo?: boolean };

export const CASE_COMMANDS: Cmd[] = [
  { key: 'code', word: 'کد', alias: ['code', 'rap', 'k'], desc: 'جستجوی کد در منوال و کتابخانه', hint: '/کد 82-002-00', arg: true },
  { key: 'qa', word: 'پرسش', alias: ['qa', 'q'], desc: 'کتابخانهٔ پرسش و پاسخِ کارگاه' },
  { key: 'device', word: 'دستگاه', alias: ['device', 'd'], desc: 'پروفایلِ همین دستگاه' },
  { key: 'consent', word: 'اجازه', alias: ['consent', 'a'], desc: 'اجازه بده — عیب‌یابی از راه دور' },
  { key: 'rerun', word: 'دوباره', alias: ['rerun', 'r'], desc: 'گرفتنِ دوبارهٔ دیاگ از راه دور' },
  { key: 'close', word: 'بستن', alias: ['close', 'x'], desc: 'بستنِ پرونده با علتِ واقعی' },
  { key: 'call', word: 'تماس', alias: ['call', 'tel'], desc: 'تماس با مشتری' },
];
export const BOT_COMMANDS: Cmd[] = [
  { key: 'code', word: 'کد', alias: ['code', 'rap', 'k'], desc: 'جستجوی کد در منوال و کتابخانه', hint: '/کد 310-330', arg: true },
  { key: 'qa', word: 'پرسش', alias: ['qa', 'q'], desc: 'کتابخانهٔ پرسش و پاسخِ کارگاه' },
  { key: 'devices', word: 'دستگاه‌ها', alias: ['devices', 'd'], desc: 'فهرست و پروفایلِ دستگاه‌ها' },
];

export function parseCommand(text: string, cmds: Cmd[]): { cmd: Cmd; arg: string } | null {
  const m = /^\/(\S+)\s*([\s\S]*)$/.exec(text.trim());
  if (!m) return null;
  const w = m[1].toLowerCase();
  const cmd = cmds.find((c) => c.word === w || c.alias.includes(w)) || cmds.find((c) => c.word.startsWith(w));
  return cmd ? { cmd, arg: m[2].trim() } : null;
}

export default function Composer({
  chips, commands, placeholder, onSend, onCommand, disabled, disabledNote, sendLabel = 'بفرست',
}: {
  chips: Chip[]; commands: Cmd[]; placeholder: string;
  onSend: (text: string) => void; onCommand: (key: string, arg: string) => void;
  disabled?: boolean; disabledNote?: ReactNode; sendLabel?: string;
}) {
  const ui = useUI();
  const [text, setText] = useState('');
  const [keys, setKeys] = useState(false);
  const [hi, setHi] = useState(0);
  const coarse = useMedia('(pointer: coarse)');
  const ta = ui.composerRef;
  const lastSent = useRef<string | null>(null);

  useEffect(() => {
    ui.setDraftHandler((t) => { setText(t); window.setTimeout(() => ta.current?.focus(), 0); });
    return () => ui.setDraftHandler(null);
  }, [ui, ta]);

  // ارتفاعِ خودکار
  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(140, el.scrollHeight)}px`;
  }, [text, ta]);

  const menu = useMemo(() => {
    const m = /^\/(\S*)$/.exec(text);
    if (!m) return [];
    const w = m[1].toLowerCase();
    return commands.filter((c) => !w || c.word.startsWith(w) || c.alias.some((a) => a.startsWith(w)));
  }, [text, commands]);
  useEffect(() => setHi(0), [menu.length]);

  const pick = (c: Cmd) => {
    if (c.arg) { setText(`/${c.word} `); ta.current?.focus(); return; }
    setText('');
    onCommand(c.key, '');
  };
  const submit = (raw = text) => {
    const t = raw.trim();
    if (!t || disabled) return;
    if (t.startsWith('/')) {
      const p = parseCommand(t, commands);
      if (p) {
        if (p.cmd.arg && !p.arg) { setText(`/${p.cmd.word} `); return; }
        onCommand(p.cmd.key, p.arg);
        setText('');
        return;
      }
    }
    lastSent.current = t;
    onSend(t);
    setText('');
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (menu.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => (h + 1) % menu.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => (h - 1 + menu.length) % menu.length); return; }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) { e.preventDefault(); pick(menu[Math.min(hi, menu.length - 1)]); return; }
    }
    if (e.key === 'Escape') { if (text) setText(''); else ta.current?.blur(); return; }
    if (e.key === 'ArrowUp' && !text && lastSent.current) { e.preventDefault(); setText(lastSent.current); return; }
    if (e.key === 'Enter' && !e.shiftKey && !coarse && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
  };

  if (disabled) {
    return <div className="v4c-composer is-disabled">{disabledNote}</div>;
  }
  const demoChips = chips.filter((c) => c.demo);
  const otherChips = chips.filter((c) => !c.demo);
  return (
    <div className={cx('v4c-composer', keys && 'is-keys')}>
      {chips.length > 0 && (
        <div className="v4c-chiprow-wrap">
          <div className={cx('v4c-chiprow', keys && 'is-grid')} role="group" aria-label="پاسخ‌های آماده">
            {demoChips.length > 0 && <span className="v4c-chiprow-k"><Sparkles size={13} /> امتحان کنید</span>}
            {demoChips.map((c) => (
              <button key={c.text} type="button" className="v4c-chip v4c-chip--reply is-demo" onClick={() => { submit(c.text); setKeys(false); }} title={c.text}>{c.label || c.text}</button>
            ))}
            {otherChips.map((c) => (
              <button key={c.text} type="button" className="v4c-chip v4c-chip--reply" onClick={() => { submit(c.text); setKeys(false); }} title={c.text}>{c.label || c.text}</button>
            ))}
          </div>
          <button type="button" className={cx('v4c-ib v4c-keys-btn', keys && 'is-on')} onClick={() => setKeys((k) => !k)}
            aria-pressed={keys} aria-label={keys ? 'بستنِ کیبوردِ پاسخ' : 'کیبوردِ پاسخ (دکمه‌های بزرگ)'} title="کیبوردِ پاسخ">
            {keys ? <X size={18} /> : <Keyboard size={18} />}
          </button>
        </div>
      )}
      {menu.length > 0 && (
        <ul className="v4c-cmdmenu" role="listbox" aria-label="فرمان‌ها">
          {menu.map((c, k) => (
            <li key={c.key} role="option" aria-selected={k === hi}>
              <button type="button" className={cx(k === hi && 'is-hi')} onMouseEnter={() => setHi(k)} onClick={() => pick(c)}>
                <b>/{c.word}</b><span>{c.desc}</span>{c.hint && <code dir="ltr">{c.hint}</code>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="v4c-inputrow">
        <button type="button" className="v4c-ib" onClick={() => { setText('/'); ta.current?.focus(); }} aria-label="فرمان‌ها (/)" title="فرمان‌ها — مثلاً ‎/کد 82-002-00"><Slash size={18} /></button>
        <button type="button" className="v4c-ib" onClick={() => ui.openSheet({ kind: 'knowledge', tab: 'codes' })} aria-label="کتابخانهٔ دانش" title="جستجو در منوال"><LibraryBig size={18} /></button>
        <textarea
          ref={ta}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          placeholder={placeholder}
          aria-label={placeholder}
          dir="auto"
          enterKeyHint="send"
        />
        <button type="button" className="v4c-send" onClick={() => submit()} disabled={!text.trim()} aria-label={sendLabel}>
          {text.trim().startsWith('/') ? <CornerDownLeft size={20} /> : <Send size={20} />}
        </button>
      </div>
    </div>
  );
}
