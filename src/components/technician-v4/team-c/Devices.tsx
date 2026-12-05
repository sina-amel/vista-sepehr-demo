'use client';
// «پروفایلِ کوچکِ دستگاه»: مشتری، مدل، سریال، IP، محل، کپی‌کانت، نسخهٔ Agent و پرونده‌های باز/بستهٔ همان دستگاه
// (پروندهٔ بسته «علتِ واقعی»اش را نشان می‌دهد — همان «تعمیرِ قبلی» برای دفعهٔ بعد).
import { ChevronLeft, Copy, Cpu, MapPin, Phone, Printer, TriangleAlert, UserRound } from 'lucide-react';
import { demo } from '@/components/technician-v4/demo';
import { cleanTitle, devices, isFixed, SERIES_FA, seriesOf, shortModel, splitCodes, stoppedOf } from './engine';
import { latestVersion } from './model';
import { faDay, faNum, telHref } from './format';
import { useStore } from './store';
import { Code, DeviceAvatar, Pill, RichText, Sheet, StatusPill, useUI } from './ui';

function casesOf(serial: string) {
  return demo.cases.filter((c) => c.device.serial === serial);
}

export function DevicesSheet({ onClose }: { onClose: () => void }) {
  const { state } = useStore();
  const ui = useUI();
  const list = devices();
  return (
    <Sheet open onClose={onClose} title="دستگاه‌ها" icon={<Printer size={20} />}>
      <ul className="v4c-devlist">
        {list.map((d) => {
          const cs = casesOf(d.serial).map((c) => ({ c, s: state.cases[c.id] }));
          const open = cs.filter((x) => x.s.status !== 'closed');
          const stopped = open.some((x) => { const r = latestVersion(x.s)?.report || x.c.report; return !isFixed(r) && !!stoppedOf(x.c, r); });
          return (
            <li key={d.serial}>
              <button type="button" className="v4c-devrow" onClick={() => ui.openSheet({ kind: 'device', serial: d.serial })}>
                <DeviceAvatar model={d.model} size={44} sev={stopped ? 'critical' : null} />
                <span className="v4c-devrow-t">
                  <b><bdi dir="ltr">{shortModel(d.model)}</bdi> · {d.org.name}</b>
                  <span>{d.location} · <bdi dir="ltr">{d.ip}</bdi></span>
                </span>
                <span className="v4c-devrow-s">
                  {stopped && <Pill tone="crit" icon={<TriangleAlert size={11} />}>خوابیده</Pill>}
                  <Pill tone={open.length ? 'accent' : 'muted'}>{open.length ? `${faNum(open.length)} پروندهٔ باز` : 'بدونِ پروندهٔ باز'}</Pill>
                </span>
                <ChevronLeft size={18} />
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

export function DeviceSheet({ serial, onClose }: { serial: string; onClose: () => void }) {
  const { state, actions } = useStore();
  const ui = useUI();
  const d = devices().find((x) => x.serial === serial);
  if (!d) return null;
  const list = casesOf(serial).map((c) => ({ c, s: state.cases[c.id] }))
    .sort((a, b) => Number(a.s.status === 'closed') - Number(b.s.status === 'closed') || Date.parse(b.c.createdAt) - Date.parse(a.c.createdAt));
  const series = seriesOf(d.model);
  const copy = (t: string) => { void navigator.clipboard?.writeText(t).then(() => actions.toast('کپی شد', 'ok')).catch(() => undefined); };
  return (
    <Sheet open onClose={onClose} title={<>پروفایلِ دستگاه · <bdi dir="ltr">{shortModel(d.model)}</bdi></>} icon={<Printer size={20} />}>
      <div className="v4c-devprof">
        <div className="v4c-devprof-head">
          <DeviceAvatar model={d.model} size={64} />
          <div>
            <b dir="ltr">{d.model}</b>
            <span>{d.org.name} · {d.location}</span>
            {series && <span className="v4c-muted">منوالِ سرویس: <bdi dir="ltr">{series}</bdi> ({SERIES_FA[series]})</span>}
          </div>
        </div>
        <dl className="v4c-kv is-grid">
          <div><dt>سریال</dt><dd><Code>{d.serial}</Code></dd></div>
          <div><dt>IP</dt><dd><Code>{d.ip}</Code><button type="button" className="v4c-ib v4c-ib--xs" onClick={() => copy(d.ip)} aria-label="کپیِ IP"><Copy size={13} /></button></dd></div>
          <div><dt><MapPin size={13} /> محل</dt><dd>{d.location}</dd></div>
          <div><dt>کپی‌کانت</dt><dd className="v4c-num">{faNum(d.impressions)}</dd></div>
          <div><dt><Cpu size={13} /> نسخهٔ Agent</dt><dd><Code>{d.agentVersion}</Code></dd></div>
          <div><dt><UserRound size={13} /> مشتری</dt><dd>{d.org.contact} · {d.org.city}</dd></div>
        </dl>
        <a className="v4c-btn v4c-btn--primary v4c-btn--block" href={telHref(d.org.phone)}><Phone size={17} /> تماس با {d.org.contact} · <bdi dir="ltr">{d.org.phone}</bdi></a>

        <h4 className="v4c-subhead">پرونده‌های این دستگاه</h4>
        <ul className="v4c-devcases">
          {list.map(({ c, s }) => {
            const r = latestVersion(s)?.report || c.report;
            const top = r.findings[0];
            const res = s.status === 'closed' ? s.resolution : null;
            return (
              <li key={c.id}>
                <button type="button" onClick={() => { onClose(); ui.go(c.id); }}>
                  <span className="v4c-devcase-top"><StatusPill status={s.status} fixed={isFixed(r)} /><span className="v4c-muted">{faDay(c.createdAt)}</span></span>
                  {res ? (
                    <span className="v4c-devcase-res">
                      <b>علتِ واقعی:</b> <RichText text={res.rootCause} />
                      {res.partsReplaced.length > 0 && <span className="v4c-muted"> — قطعه: <RichText text={res.partsReplaced.join('، ')} /></span>}
                      {res.codes.length > 0 && <span className="v4c-codes">{res.codes.map((x) => <Code key={x}>{x}</Code>)}</span>}
                    </span>
                  ) : (
                    <span className="v4c-devcase-res">{top && <><bdi dir="ltr" className="v4c-code">{splitCodes(top.code)[0]}</bdi> <RichText text={cleanTitle(top.title)} /></>}</span>
                  )}
                  <ChevronLeft size={17} className="v4c-devcase-go" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </Sheet>
  );
}
