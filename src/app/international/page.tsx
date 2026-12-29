'use client';
import Link from 'next/link';
import { useState } from 'react';
import { portfolioReport, pilot, pilotTriage, type ObservationOption } from '@/lib/portfolio-demo';
type Lang = 'en' | 'de';
const copy = {
 en: {
  title:'Remote diagnostics for managed print services', subtitle:'See how a technician can turn device evidence into a better service decision before a visit.',
  badge:'PORTFOLIO • VIEWING AND EVALUATION ONLY', demo:'Interactive sample • synthetic data', pilot:'Verified workshop pilot • July 2026',
  pilotNote:'One historical B8155 readout, not a live feed. No dispatch or live notification was demonstrated.',
  meter:'Meter reading', toner:'Black toner', drum:'Drum life', warnings:'Warnings', triage:'5 empty-tray warnings + 1 cloud-connectivity warning. In the demo rules, all six are informational, not repair orders.',
  step:'02 / Diagnose', step1:'01 / Capture', step3:'03 / Explain', sample:'Synthetic WorkCentre 5855 replay',
  alerts:'Current status', alert:'Area 2 jam; printing and copying stopped', history:'Fault history', chronic:'CRUM communication • 40 recorded events; 8 recent entries',
  choose:'Add a technician observation', none:'Initial report', noPaper:'No paper visible in area 2A', sensorHigh:'083-160 stays High', reset:'Reset',
  ranked:'Ranked causes', score:'Rule score (not probability)', current:'Top-ranked finding', initial:'CRUM communication fault', jam:'Possible false jam in Area 2',
  next:'Recommended next check', first:'Verify whether paper is actually obstructing the path before replacing parts.', nextSensor:'Have a qualified technician check the duplex sensor (083-160) according to the authorized service procedure.', nextCircuit:'The reported High reading focuses investigation on the sensor or its circuit; verify before replacing anything.',
  why:'Evidence behind the ranking', whyBefore:'Repeated historical CRUM faults compete with a current paper-path stop.', whyAfter:'A new on-site observation raises the current jam above the historical fault.', whySensor:'The empty path and reported High sensor state add evidence of a possible sensor or circuit issue.',
  notice:'No commands are sent to a device. This is a local replay, not a repair instruction or proof of a completed repair. Scores come from the same deterministic engine as the Persian demo.',
  changed:'Observation processed', summary:'Service decision', report:'A useful report separates history from the current symptom, records what was checked, and gives the technician a targeted next step.',
  original:'Original Persian workspace', manual:'Knowledge retrieval demo', source:'GitHub code & tests', home:'Overview', code:'Fault code', evaluation:'Read-only portfolio by Sina Amelasli · © 2026',
  other:'Secondary finding',
 },
 de: {
  title:'Ferndiagnose für Managed Print Services', subtitle:'So werden Gerätedaten vor einem Serviceeinsatz zu einer fundierten technischen Entscheidung.',
  badge:'PORTFOLIO • NUR ZUR ANSICHT UND BEWERTUNG', demo:'Interaktives Beispiel • synthetische Daten', pilot:'Dokumentierter Werkstatttest • Juli 2026',
  pilotNote:'Ein historischer B8155-Messwert, keine Live-Daten. Ein Serviceauftrag oder Live-Alarm wurde nicht nachgewiesen.',
  meter:'Zählerstand', toner:'Schwarzer Toner', drum:'Trommelzustand', warnings:'Meldungen', triage:'5 Meldungen zu leeren Papierfächern + 1 Cloud-Verbindungsmeldung. Nach den Demoregeln sind alle sechs Hinweise, keine Reparaturaufträge.',
  step:'02 / Diagnose', step1:'01 / Erfassung', step3:'03 / Erklärung', sample:'Synthetischer WorkCentre-5855-Testfall',
  alerts:'Aktueller Status', alert:'Papierstau in Bereich 2; Drucken und Kopieren gestoppt', history:'Fehlerhistorie', chronic:'CRUM-Kommunikation • 40 erfasste Ereignisse; 8 letzte Einträge',
  choose:'Technikerbeobachtung hinzufügen', none:'Erstbericht', noPaper:'Kein Papier in Bereich 2A sichtbar', sensorHigh:'083-160 bleibt High', reset:'Zurücksetzen',
  ranked:'Priorisierte Ursachen', score:'Regelwert (keine Wahrscheinlichkeit)', current:'Höchste Priorität', initial:'CRUM-Kommunikationsfehler', jam:'Möglicher Scheinstau in Bereich 2',
  next:'Empfohlener nächster Prüfschritt', first:'Vor einem Teilewechsel prüfen, ob der Papierweg tatsächlich blockiert ist.', nextSensor:'Den Duplexsensor (083-160) durch eine qualifizierte Fachkraft nach autorisierter Serviceanleitung prüfen lassen.', nextCircuit:'Der gemeldete High-Wert lenkt die Prüfung auf Sensor oder Schaltung; vor einem Teilewechsel verifizieren.',
  why:'Belege für die Priorisierung', whyBefore:'Wiederholte CRUM-Fehler der Historie konkurrieren mit dem aktuellen Papierweg-Stopp.', whyAfter:'Die neue Beobachtung am Gerät priorisiert den aktuellen Stau gegenüber dem historischen Fehler.', whySensor:'Freier Papierweg und gemeldeter High-Sensorzustand sind Hinweise auf Sensor oder Schaltung.',
  notice:'Es werden keine Gerätebefehle gesendet. Lokale Simulation, keine Reparaturanleitung und kein Nachweis einer abgeschlossenen Reparatur. Die Regelwerte stammen aus derselben deterministischen Engine wie im persischen Demo.',
  changed:'Beobachtung ausgewertet', summary:'Serviceentscheidung', report:'Ein hilfreicher Bericht trennt Historie und aktuelles Symptom, dokumentiert Prüfungen und empfiehlt gezielte nächste Schritte.',
  original:'Persische Technikeroberfläche', manual:'Wissenssuche-Demo', source:'GitHub-Code & Tests', home:'Übersicht', code:'Fehlercode', evaluation:'Portfolio von Sina Amelasli · © 2026 · Nur zur Ansicht',
  other:'Weitere Ursache',
 }
} as const;
export default function InternationalDemo() {
 const [lang,setLang] = useState<Lang>('en');
 const [stage,setStage] = useState<ObservationOption>('none');
 const t = copy[lang], result = portfolioReport(stage);
 const top = result.findings[0];
 function label(code: string | null) { return code?.startsWith('341-371') ? t.initial : code?.startsWith('82-002') ? stage === 'none' ? t.alert : t.jam : t.other; }
 return <main className="portfolio" lang={lang}>
  <header className="pf-header"><div className="pf-brand"><span className="pf-mark">V</span><strong>Vista Sepehr</strong><span> / {t.home}</span></div><div className="pf-langs" aria-label="Language"><button aria-pressed={lang==='en'} onClick={()=>setLang('en')}>EN</button><button aria-pressed={lang==='de'} onClick={()=>setLang('de')}>DE</button></div></header>
  <div className="pf-hero"><span className="pf-kicker">{t.badge}</span><h1>{t.title}</h1><p>{t.subtitle}</p><div className="pf-nav"><a href="#capture">{t.step1}</a><a href="#diagnose">{t.step}</a><a href="#explain">{t.step3}</a></div></div>
  <section id="capture" className="pf-panel"><div className="pf-label">{t.step1}</div><h2>{t.pilot}</h2><p>{pilot.model} · {t.pilotNote}</p>
   <div className="pf-metrics">{[[t.meter,pilot.meter],[t.toner,pilot.toner+'%'],[t.drum,pilot.drum+'%'],[t.warnings,pilotTriage.length]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><p className="pf-info">{t.triage}</p>
  </section>
  <section id="diagnose" className="pf-panel"><div className="pf-label">{t.step}</div><h2>{t.sample}</h2><span className="pf-chip">{t.demo}</span><div className="pf-grid">
   <div className="pf-inset"><h3>{t.alerts}</h3><span className="pf-stop">82-002-00</span><p>{t.alert}</p><h3>{t.history}</h3><p>{t.chronic}</p><h3>{t.choose}</h3><div className="pf-actions">{(['none','noPaper','sensorHigh'] as const).map(s=><button key={s} onClick={()=>setStage(s)} aria-pressed={s===stage}>{t[s]}</button>)}</div></div>
   <div className="pf-inset" aria-live="polite"><div className="pf-label">{t.current}</div><h3>{top?.code} · {label(top?.code ?? null)}</h3>{stage!=='none'&&<span className="pf-chip">{t.changed}</span>}<h4>{t.ranked}</h4>
    {result.findings.slice(0,4).map((f,i)=><div className="pf-ranking" key={i}><div><strong>{f.code}</strong> · {label(f.code)} <b>{Math.round(f.score)}</b></div><div className="pf-track"><span style={{width:Math.min(100,f.score)+'%'}}/></div></div>)}
    <small>{t.score}</small>
   </div>
  </div></section>
  <section id="explain" className="pf-panel"><div className="pf-label">{t.step3}</div><h2>{t.summary}</h2><div className="pf-grid"><div className="pf-inset"><h3>{t.why}</h3><p>{stage==='none'?t.whyBefore:stage==='noPaper'?t.whyAfter:t.whySensor}</p></div><div className="pf-inset"><h3>{t.next}</h3><p>{stage==='none'?t.first:stage==='noPaper'?t.nextSensor:t.nextCircuit}</p></div></div><p>{t.report}</p><p className="pf-info">{t.notice}</p></section>
  <footer className="pf-footer"><Link href="/demo">{t.original}</Link><Link href="/ask">{t.manual}</Link><a href="https://github.com/sina-amel/vista-sepehr-demo">{t.source}</a><span>{t.evaluation}</span></footer>
 </main>
}
