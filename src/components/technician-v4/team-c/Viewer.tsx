'use client';
// نمایشگرِ تمام‌صفحهٔ صفحه‌های منوال و تصاویرِ دیاگ: دو انگشت = بزرگ‌نمایی، دو ضربه = زوم/برگشت، کشیدن = صفحهٔ بعد،
// «ستونِ چپ/راست» برای صفحه‌های دوستونهٔ منوال روی گوشی (نیمِ صفحه هم‌عرضِ گوشی). صفحه‌کلید: ←/→، +/−، 0، Esc.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ChevronLeft, ChevronRight, ImageOff, LoaderCircle, Maximize, Minus, PanelLeft, PanelRight, Plus, X } from 'lucide-react';
import type { PageItem } from './engine';
import { faNum } from './format';
import { cx, RichText } from './ui';

type T = { s: number; x: number; y: number };
type P = { x: number; y: number };
const MAX = 8;
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a: P, b: P): P => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export default function Viewer({ items, start, onClose }: { items: PageItem[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(() => Math.max(0, Math.min(start, items.length - 1)));
  const item = items[i];
  const stage = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [t, setT] = useState<T>({ s: 1, x: 0, y: 0 });
  const tRef = useRef(t);
  tRef.current = t;
  const [drag, setDrag] = useState(0);
  const dragRef = useRef(0);
  const [anim, setAnim] = useState(false);
  const [hint, setHint] = useState(true);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    const h = window.setTimeout(() => setHint(false), 3200);
    return () => window.clearTimeout(h);
  }, []);

  const base = nat && box.w && box.h ? Math.min(box.w / nat.w, box.h / nat.h, 2) : 1;
  const bw = nat ? nat.w * base : 0;
  const bh = nat ? nat.h * base : 0;

  const clamp = useCallback((n: T): T => {
    const s = Math.min(MAX, Math.max(1, n.s));
    const dw = bw * s;
    const dh = bh * s;
    const x = dw <= box.w ? (box.w - dw) / 2 : Math.min(0, Math.max(box.w - dw, n.x));
    const y = dh <= box.h ? (box.h - dh) / 2 : Math.min(0, Math.max(box.h - dh, n.y));
    return { s, x, y };
  }, [bw, bh, box.w, box.h]);
  const clampRef = useRef(clamp);
  clampRef.current = clamp;

  const zoomAt = useCallback((s2: number, cx: number, cy: number) => {
    const cur = tRef.current;
    const s = Math.min(MAX, Math.max(1, s2));
    const u = (cx - cur.x) / cur.s;
    const v = (cy - cur.y) / cur.s;
    setT(clampRef.current({ s, x: cx - u * s, y: cy - v * s }));
  }, []);
  const fit = useCallback(() => { setAnim(true); setT(clampRef.current({ s: 1, x: 0, y: 0 })); }, []);

  // صفحهٔ تازه یا تغییرِ اندازه: برگرد به «کلِ صفحه»
  useEffect(() => { setT(clamp({ s: 1, x: 0, y: 0 })); }, [clamp]);
  useEffect(() => { setNat(null); setFailed(false); }, [i]);

  // پیش‌بارگذاریِ صفحه‌های کناری
  useEffect(() => {
    [items[i + 1], items[i - 1]].forEach((it) => { if (it) { const im = new Image(); im.src = it.src; } });
  }, [i, items]);

  const go = useCallback((d: number) => {
    setAnim(false);
    setI((k) => Math.max(0, Math.min(items.length - 1, k + d)));
  }, [items.length]);
  const column = (side: 'left' | 'right') => {
    if (!bw) return;
    const s = Math.min(MAX, Math.max(1, box.w / (bw / 2)));
    setAnim(true);
    setT(clamp({ s, x: side === 'left' ? 0 : box.w - bw * s, y: 0 }));
  };
  const step = (f: number) => { setAnim(true); zoomAt(tRef.current.s * f, box.w / 2, box.h / 2); };

  // صفحه‌کلید (در صفحهٔ راست‌به‌چپ «بعدی» سمتِ چپ است)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(-1); }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); setAnim(true); zoomAt(tRef.current.s * 1.4, box.w / 2, box.h / 2); }
      else if (e.key === '-') { e.preventDefault(); setAnim(true); zoomAt(tRef.current.s / 1.4, box.w / 2, box.h / 2); }
      else if (e.key === '0') { e.preventDefault(); fit(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [go, onClose, zoomAt, fit, box.w, box.h]);

  // چرخِ ماوس / دو انگشت روی تاچ‌پد = زوم
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setAnim(false);
      zoomAt(tRef.current.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  // اشاره‌گرها: یک انگشت = جابه‌جایی (در زوم) یا کشیدن برای صفحهٔ بعد؛ دو انگشت = بزرگ‌نمایی
  const pts = useRef(new Map<number, P>());
  const g = useRef<{ mode: 'none' | 'pan' | 'pinch' | 'swipe'; s0: P; st: T; d0: number; m0: P; moved: boolean }>({ mode: 'none', s0: { x: 0, y: 0 }, st: t, d0: 1, m0: { x: 0, y: 0 }, moved: false });
  const lastTap = useRef<{ t: number; p: P } | null>(null);
  const local = (e: { clientX: number; clientY: number }): P => {
    const r = stage.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    stage.current?.setPointerCapture(e.pointerId);
    const p = local(e);
    pts.current.set(e.pointerId, p);
    setAnim(false);
    setHint(false);
    if (pts.current.size === 1) {
      g.current = { mode: tRef.current.s > 1.02 ? 'pan' : 'swipe', s0: p, st: tRef.current, d0: 1, m0: p, moved: false };
    } else if (pts.current.size === 2) {
      const [a, b] = Array.from(pts.current.values());
      g.current = { mode: 'pinch', s0: p, st: tRef.current, d0: Math.max(10, dist(a, b)), m0: mid(a, b), moved: true };
      dragRef.current = 0;
      setDrag(0);
    }
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (!pts.current.has(e.pointerId)) return;
    const p = local(e);
    pts.current.set(e.pointerId, p);
    const G = g.current;
    if (G.mode === 'pinch' && pts.current.size >= 2) {
      const [a, b] = Array.from(pts.current.values());
      const s = Math.min(MAX, Math.max(1, (G.st.s * dist(a, b)) / G.d0));
      const m = mid(a, b);
      const u = (G.m0.x - G.st.x) / G.st.s;
      const v = (G.m0.y - G.st.y) / G.st.s;
      setT(clampRef.current({ s, x: m.x - u * s, y: m.y - v * s }));
    } else if (G.mode === 'pan') {
      const dx = p.x - G.s0.x;
      const dy = p.y - G.s0.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) G.moved = true;
      setT(clampRef.current({ s: G.st.s, x: G.st.x + dx, y: G.st.y + dy }));
    } else if (G.mode === 'swipe') {
      const dx = p.x - G.s0.x;
      const dy = p.y - G.s0.y;
      if (Math.abs(dx) + Math.abs(dy) > 6) G.moved = true;
      if (Math.abs(dx) > Math.abs(dy)) { dragRef.current = dx; setDrag(dx); }
    }
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const p = pts.current.get(e.pointerId) || local(e);
    pts.current.delete(e.pointerId);
    const G = g.current;
    if (G.mode === 'pinch') {
      if (pts.current.size === 1) {
        const [q] = Array.from(pts.current.values());
        g.current = { mode: 'pan', s0: q, st: tRef.current, d0: 1, m0: q, moved: true };
      } else if (!pts.current.size) g.current.mode = 'none';
      return;
    }
    if (pts.current.size) return;
    if (G.mode === 'swipe') {
      const dx = dragRef.current;
      dragRef.current = 0;
      setAnim(true);
      setDrag(0);
      if (Math.abs(dx) > 60) { go(dx > 0 ? 1 : -1); g.current.mode = 'none'; return; }
    }
    if (!G.moved) {
      const tNow = Date.now();
      const lt = lastTap.current;
      if (lt && tNow - lt.t < 320 && dist(lt.p, p) < 30) {
        lastTap.current = null;
        setAnim(true);
        if (tRef.current.s > 1.05) fit(); else zoomAt(2.6, p.x, p.y);
      } else lastTap.current = { t: tNow, p };
    }
    g.current.mode = 'none';
  };

  const zoomed = t.s > 1.02;
  return (
    <div ref={root} className="v4c-viewer" role="dialog" aria-modal="true" aria-label={item.title} tabIndex={-1}>
      <header className="v4c-viewer-bar">
        <button type="button" className="v4c-ib v4c-ib--dark" onClick={onClose} aria-label="بستن (Esc)"><X size={22} /></button>
        <div className="v4c-viewer-title">
          <b><RichText text={item.title} /></b>
          <small><RichText text={item.sub} /></small>
        </div>
        <span className="v4c-viewer-count">{faNum(i + 1)} / {faNum(items.length)}</span>
      </header>

      <div
        ref={stage}
        className={cx('v4c-viewer-stage', zoomed && 'is-zoomed')}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {!failed && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={item.src}
            src={item.src}
            alt={item.title}
            draggable={false}
            onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            onError={() => setFailed(true)}
            className={cx('v4c-viewer-img', !nat && 'is-loading')}
            style={nat ? {
              width: bw, height: bh,
              transform: `translate3d(${t.x + drag}px, ${t.y}px, 0) scale(${t.s})`,
              transition: anim ? 'transform .24s cubic-bezier(.2,.8,.2,1)' : 'none',
            } : undefined}
          />
        )}
        {!nat && !failed && <span className="v4c-viewer-wait"><LoaderCircle size={28} className="v4c-spin" /></span>}
        {failed && (
          <div className="v4c-viewer-missing">
            <ImageOff size={34} />
            <b>این صفحه هنوز در کتابخانهٔ تصاویرِ منوال نیست</b>
            <span>صفحهٔ بعد/قبل را ببینید یا شمارهٔ صفحه را در منوالِ PDF باز کنید.</span>
          </div>
        )}
        {hint && (
          <div className="v4c-viewer-hint" aria-hidden>دو انگشت: بزرگ‌نمایی · دو ضربه: زوم · بکشید: صفحهٔ بعد</div>
        )}
        {items.length > 1 && (
          <>
            <button type="button" className="v4c-viewer-nav is-prev" onClick={() => go(-1)} disabled={i === 0} aria-label="صفحهٔ قبل"><ChevronRight size={26} /></button>
            <button type="button" className="v4c-viewer-nav is-next" onClick={() => go(1)} disabled={i === items.length - 1} aria-label="صفحهٔ بعد"><ChevronLeft size={26} /></button>
          </>
        )}
      </div>

      <footer className="v4c-viewer-foot">
        <div className="v4c-viewer-tools">
          {item.kind === 'manual' && (
            <>
              <button type="button" className="v4c-vbtn" onClick={() => column('right')} title="نیمهٔ راستِ صفحه هم‌عرضِ صفحه‌نمایش"><PanelRight size={18} /><span>ستونِ راست</span></button>
              <button type="button" className="v4c-vbtn" onClick={() => column('left')} title="نیمهٔ چپِ صفحه هم‌عرضِ صفحه‌نمایش"><PanelLeft size={18} /><span>ستونِ چپ</span></button>
            </>
          )}
          <button type="button" className="v4c-vbtn" onClick={() => step(1 / 1.5)} disabled={!zoomed} aria-label="کوچک‌نمایی"><Minus size={18} /></button>
          <button type="button" className="v4c-vbtn" onClick={() => step(1.5)} aria-label="بزرگ‌نمایی"><Plus size={18} /></button>
          <button type="button" className="v4c-vbtn" onClick={fit} disabled={!zoomed} aria-label="کلِ صفحه"><Maximize size={17} /><span>کلِ صفحه</span></button>
        </div>
        {items.length > 1 && (
          <div className="v4c-viewer-thumbs">
            {items.map((it, k) => (
              <button key={`${it.src}-${k}`} type="button" className={cx('v4c-viewer-thumb', k === i && 'is-on')} onClick={() => setI(k)} aria-label={`صفحهٔ ${faNum(k + 1)}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.src} alt="" loading="lazy" draggable={false} />
                <span>{faNum(k + 1)}</span>
              </button>
            ))}
          </div>
        )}
      </footer>
    </div>
  );
}
