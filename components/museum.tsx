'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import * as C from '@/lib/content'
import { hotaru, logo, photoCrowd, photoWomen } from '@/lib/assets'
import { voiceClips } from '@/lib/voice'

type Screen = 'splash' | 'menu' | 'hall' | 'timeline' | 'exhibition' | 'verdict' | 'sources' | 'credits'
const TOUR_PASSWORD = 'abdo'

/* Abdulrahman's supplied AH academic emblem (transparent-background image,
   embedded in lib/assets.ts) — used on splash, header, credits and footer. */
function Emblem({ className = '' }: { className?: string }) {
  return <img className={`emblem ${className}`} src={logo} alt="شعار متحف التاريخ" />
}

function useTypewriter(text: string, key: string) {
  const [shown, setShown] = useState('')
  useEffect(() => {
    setShown('')
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(text); return }
    let i = 0
    const id = window.setInterval(() => { i += 2; setShown(text.slice(0, i)); if (i >= text.length) window.clearInterval(id) }, 24)
    return () => window.clearInterval(id)
  }, [text, key])
  return shown
}

export default function Museum() {
  const [screen, setScreen] = useState<Screen>('splash')
  const [hallIdx, setHallIdx] = useState(0)
  const [visited, setVisited] = useState<string[]>([])
  const [muted, setMuted] = useState(false)
  const [bubbleKey, setBubbleKey] = useState(0)
  const [slider, setSlider] = useState(50)
  const [openEvent, setOpenEvent] = useState<number | null>(null)
  const [pwOpen, setPwOpen] = useState(false)
  const [pw, setPw] = useState('')
  const [pwError, setPwError] = useState('')
  const [tour, setTour] = useState<{ active: boolean; step: number; paused: boolean }>({ active: false, step: 0, paused: false })
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const timerRef = useRef<number | null>(null)
  const tourTimersRef = useRef<number[]>([])
  const tourDataRef = useRef<{ clips: Record<string, string>; scripts: Record<string, string>; durations: Record<string, number> } | null>(null)
  const [tourScript, setTourScript] = useState('')
  const runTourStepRef = useRef<(step: number) => void>(() => {})
  const unlockedRef = useRef(false)
  const mutedRef = useRef(false)
  mutedRef.current = muted

  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem('museum1919-visited') || '[]')
      if (Array.isArray(v)) setVisited(v)
      setMuted(localStorage.getItem('museum1919-muted') === '1')
    } catch { /* ignore */ }
  }, [])
  useEffect(() => { try { localStorage.setItem('museum1919-visited', JSON.stringify(visited)) } catch { /* ignore */ } }, [visited])
  useEffect(() => { try { localStorage.setItem('museum1919-muted', muted ? '1' : '0') } catch { /* ignore */ } }, [muted])

  const playClip = useCallback((name: string, onEnded?: () => void) => {
    if (mutedRef.current || !voiceClips[name]) { if (onEnded) timerRef.current = window.setTimeout(onEnded, 5000); return }
    if (!audioRef.current) audioRef.current = new Audio()
    const a = audioRef.current
    a.pause(); a.src = voiceClips[name]
    a.onended = () => { if (onEnded) timerRef.current = window.setTimeout(onEnded, 900) }
    a.play().catch(() => { if (onEnded) timerRef.current = window.setTimeout(onEnded, 6000) })
  }, [])

  const bubbleText = tour.active && tourScript ? tourScript
    : screen === 'hall' ? C.halls[hallIdx].bubble
    : screen === 'timeline' ? C.narration.timeline
    : screen === 'exhibition' ? C.narration.exhibition
    : screen === 'verdict' ? C.narration.verdict
    : screen === 'sources' ? C.narration.sources
    : C.narration.intro
  const clipName = screen === 'hall' ? C.halls[hallIdx].clip
    : screen === 'timeline' ? 'timeline' : screen === 'exhibition' ? 'exhibition'
    : screen === 'verdict' ? 'verdict' : screen === 'sources' ? 'sources' : 'intro'
  const typed = useTypewriter(bubbleText, `${screen}-${hallIdx}-${bubbleKey}-${tour.active ? tour.step : -1}`)

  const go = useCallback((s: Screen, hall?: number) => {
    if (hall !== undefined) setHallIdx(hall)
    setScreen(s); setBubbleKey(k => k + 1); setSlider(50)
    window.scrollTo({ top: 0 })
    if (s === 'hall' && hall !== undefined) setVisited(v => [...new Set([...v, C.halls[hall].id])])
  }, [])

  useEffect(() => {
    if (screen === 'splash' || tour.active) return
    if (unlockedRef.current) playClip(clipName)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, hallIdx])

  const startFromSplash = () => { unlockedRef.current = true; go('menu'); playClip('intro') }
  const replay = () => { unlockedRef.current = true; if (tour.active) { runTourStepRef.current(tour.step); return } setBubbleKey(k => k + 1); playClip(clipName) }

  // ---- Presentation auto-tour: Hotaru tours hands-free and reads everything ----
  type TourStep = { screen: Screen; hall?: number; clip: string; label: string; target?: string; sliderTo?: number; events?: number[] }
  const tourSteps: TourStep[] = [
    { screen: 'menu', clip: 'welcome', label: 'الترحيب وسؤال البحث', target: 'menu-hero' },
    { screen: 'menu', clip: 'starting', label: 'نقطة الانطلاق قبل 1919', target: 'menu-start' },
    { screen: 'hall', hall: 0, clip: 'hall1before', label: 'القاعة الأولى: قبل الثورة', target: 'hall-slider', sliderTo: 100 },
    { screen: 'hall', hall: 0, clip: 'hall1after', label: 'القاعة الأولى: بعد الثورة', target: 'hall-slider', sliderTo: 0 },
    { screen: 'hall', hall: 0, clip: 'hall1quote', label: 'القاعة الأولى: الاقتباس والتحليل', target: 'hall-quote', sliderTo: 50 },
    { screen: 'hall', hall: 1, clip: 'hall2before', label: 'القاعة الثانية: قبل الثورة', target: 'hall-slider', sliderTo: 100 },
    { screen: 'hall', hall: 1, clip: 'hall2after', label: 'القاعة الثانية: بعد الثورة', target: 'hall-slider', sliderTo: 0 },
    { screen: 'hall', hall: 1, clip: 'hall2quote', label: 'المادة الثالثة من دستور 1923', target: 'hall-quote', sliderTo: 50 },
    { screen: 'hall', hall: 1, clip: 'hall2table', label: 'التحفظات البريطانية 1922', target: 'hall-table' },
    { screen: 'hall', hall: 2, clip: 'hall3before', label: 'القاعة الثالثة: قبل الثورة', target: 'hall-slider', sliderTo: 100 },
    { screen: 'hall', hall: 2, clip: 'hall3after', label: 'القاعة الثالثة: بعد الثورة', target: 'hall-slider', sliderTo: 0 },
    { screen: 'hall', hall: 2, clip: 'hall3quote', label: 'طه حسين والتحليل', target: 'hall-quote', sliderTo: 50 },
    { screen: 'timeline', clip: 'timeline1', label: 'الخط الزمني: الأحداث 1–6', target: 'timeline-list', events: [0, 1, 2, 3, 4, 5] },
    { screen: 'timeline', clip: 'timeline2', label: 'الخط الزمني: الأحداث 7–12', target: 'timeline-list', events: [6, 7, 8, 9, 10, 11] },
    { screen: 'timeline', clip: 'timeline3', label: 'الخط الزمني: الأحداث 13–18', target: 'timeline-list', events: [12, 13, 14, 15, 16, 17] },
    { screen: 'exhibition', clip: 'exhibition1', label: 'المعرض الوثائقي: وثيقة الحشود', target: 'doc1' },
    { screen: 'exhibition', clip: 'exhibition2', label: 'المعرض الوثائقي: وثيقة النساء', target: 'doc2' },
    { screen: 'exhibition', clip: 'constitution', label: 'مواد دستور 1923', target: 'doc-constitution' },
    { screen: 'exhibition', clip: 'declaration', label: 'تصريح 28 فبراير 1922', target: 'doc-declaration' },
    { screen: 'exhibition', clip: 'labour', label: 'وثيقة فيلق العمل المصري', target: 'doc-labour' },
    { screen: 'verdict', clip: 'idea', label: 'الفكرة المركزية للبحث', target: 'verdict-idea' },
    { screen: 'verdict', clip: 'limits', label: 'حدود الثورة', target: 'verdict-limits' },
    { screen: 'verdict', clip: 'beforeafter', label: 'جدول مقارنة قبل/بعد', target: 'verdict-table' },
    { screen: 'verdict', clip: 'impact', label: 'مستويات الأثر والأدلة', target: 'verdict-impact' },
    { screen: 'verdict', clip: 'verdict', label: 'الخلاصة', target: 'verdict-final' },
    { screen: 'sources', clip: 'sourcesintro', label: 'سجل المصادر والمنهجية', target: 'sources-intro' },
    { screen: 'sources', clip: 'sources12', label: 'المصدران الأول والثاني', target: 'source-1' },
    { screen: 'sources', clip: 'sources34', label: 'المصدران الثالث والرابع', target: 'source-3' },
    { screen: 'sources', clip: 'sources567', label: 'المصادر الخامس والسادس والسابع', target: 'source-5' },
    { screen: 'sources', clip: 'photosclosing', label: 'مصادر الصور وبيان الحدود', target: 'sources-photo' },
    { screen: 'credits', clip: 'closing', label: 'ختام الجولة', target: 'credits-main' },
  ]
  const clearTourTimers = () => { tourTimersRef.current.forEach(t => window.clearInterval(t)); tourTimersRef.current = [] }
  const highlightTourTarget = useCallback((target?: string) => {
    document.querySelectorAll('.tour-highlight').forEach(el => el.classList.remove('tour-highlight'))
    if (!target) return
    const el = document.getElementById(target)
    if (!el) return
    el.classList.add('tour-highlight')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
  }, [])
  const runTourStep = useCallback((step: number) => {
    const s = tourSteps[step]
    const data = tourDataRef.current
    if (!s || !data) { setTour({ active: false, step: 0, paused: false }); setTourScript(''); go('menu'); return }
    clearTourTimers()
    go(s.screen, s.hall)
    setTourScript(data.scripts[s.clip] || '')
    setBubbleKey(k => k + 1)
    const advance = () => {
      setTour(state => {
        if (!state.active || state.paused) return state
        const next = step + 1
        if (next >= tourSteps.length) {
          window.setTimeout(() => { setTourScript(''); go('menu') }, 60)
          return { active: false, step: 0, paused: false }
        }
        window.setTimeout(() => runTourStep(next), 60)
        return { ...state, step: next }
      })
    }
    // scroll + highlight after the screen renders
    tourTimersRef.current.push(window.setTimeout(() => highlightTourTarget(s.target), 450))
    // animate the before/after slider hands-free
    if (s.sliderTo !== undefined) {
      const from = s.sliderTo === 100 ? 0 : s.sliderTo === 0 ? 100 : 50
      setSlider(from)
      const started = Date.now()
      const iv = window.setInterval(() => {
        const t = Math.min(1, (Date.now() - started) / 4000)
        setSlider(Math.round(from + (s.sliderTo! - from) * t))
        if (t >= 1) window.clearInterval(iv)
      }, 60)
      tourTimersRef.current.push(iv)
    }
    // open timeline events one by one
    if (s.events && s.events.length) {
      const per = Math.max(6000, ((data.durations[s.clip] || 60) * 1000) / s.events.length)
      s.events.forEach((ev, i) => {
        tourTimersRef.current.push(window.setTimeout(() => {
          setOpenEvent(ev)
          const el = document.getElementById(`event-${ev}`)
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }, 600 + i * per))
      })
    }
    const fallbackMs = Math.max(8000, ((data.scripts[s.clip] || '').length / 18) * 1000)
    if (mutedRef.current || !data.clips[s.clip]) {
      timerRef.current = window.setTimeout(advance, fallbackMs)
      return
    }
    if (!audioRef.current) audioRef.current = new Audio()
    const a = audioRef.current
    a.pause(); a.src = data.clips[s.clip]
    a.onended = () => { timerRef.current = window.setTimeout(advance, 900) }
    a.play().catch(() => { timerRef.current = window.setTimeout(advance, fallbackMs) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go, highlightTourTarget])
  runTourStepRef.current = runTourStep
  const startTour = async () => {
    unlockedRef.current = true
    if (!tourDataRef.current) {
      const [meta, p1, p2, p3, p4, p5, p6] = await Promise.all([
        import('@/lib/tour-voice'), import('@/lib/tour-voice-1'), import('@/lib/tour-voice-2'),
        import('@/lib/tour-voice-3'), import('@/lib/tour-voice-4'), import('@/lib/tour-voice-5'),
        import('@/lib/tour-voice-6'),
      ])
      tourDataRef.current = {
        clips: { ...p1.clips, ...p2.clips, ...p3.clips, ...p4.clips, ...p5.clips, ...p6.clips },
        scripts: meta.tourScripts, durations: meta.tourDurations,
      }
    }
    setTour({ active: true, step: 0, paused: false })
    window.setTimeout(() => runTourStep(0), 80)
  }
  const stopTour = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current)
    clearTourTimers()
    audioRef.current?.pause()
    document.querySelectorAll('.tour-highlight').forEach(el => el.classList.remove('tour-highlight'))
    setTourScript('')
    setTour({ active: false, step: 0, paused: false }); go('menu')
  }
  const toggleTourPause = () => {
    if (tour.paused) { setTour(t => ({ ...t, paused: false })); runTourStep(tour.step) }
    else {
      if (timerRef.current) window.clearTimeout(timerRef.current)
      clearTourTimers()
      audioRef.current?.pause()
      setTour(t => ({ ...t, paused: true }))
    }
  }
  const submitPw = (e: React.FormEvent) => {
    e.preventDefault()
    if (pw === TOUR_PASSWORD) { setPwOpen(false); setPw(''); setPwError(''); startTour() }
    else setPwError('كلمة السر غير صحيحة، حاول مرة أخرى.')
  }

  const doorOpen = Math.min(visited.filter(v => v.startsWith('hall')).length, 3)
  const guide = (
    <div className="guide">
      <button className="guide-portrait" onDoubleClick={replay} onClick={() => { unlockedRef.current = true }} aria-label="هوتارو، حارسة المتحف. اضغط مرتين لسماعها" title="اضغط عليّ مرتين عشان تسمعني">
        <img src={hotaru} alt="هوتارو، حارسة المتحف" />
        <span className="nameplate">هوتارو · حارسة المتحف</span>
      </button>
      <div className="bubble" dir="rtl">
        <p>{typed}<span className="caret">▍</span></p>
        <button className="listen" onClick={replay}>▶ اسمعني</button>
        <span className="hint">اضغط عليّ مرتين عشان تسمعني</span>
      </div>
    </div>
  )

  if (screen === 'splash') return (
    <main className="splash" onClick={startFromSplash}>
      <div className="sparkles" aria-hidden>{Array.from({ length: 14 }).map((_, i) => <i key={i} style={{ left: `${(i * 71) % 100}%`, top: `${(i * 37) % 100}%`, animationDelay: `${i * 0.35}s` }} />)}</div>
      <Emblem className="splash-emblem" />
      <h1 className="splash-name" dir="ltr">ABD AL-RAHMAN HISHAM</h1>
      <p className="splash-ar">عبدالرحمن هشام</p>
      <h2 className="splash-title">متحف 1919 التفاعلي</h2>
      <p className="splash-sub">{C.title}</p>
      <span className="tap-pill">اضغط في أي مكان للبدء</span>
    </main>
  )

  return (
    <div className="shell">
      <header className="topbar">
        <button className="brand" onClick={() => go('menu')}>
          <Emblem className="brand-emblem" />
          <span><b dir="ltr">Abd Al-Rahman Hisham</b><small>متحف 1919 التفاعلي · THE 1919 MUSEUM</small></span>
        </button>
        <nav className="topnav">
          <button onClick={() => go('menu')}>الرئيسية</button>
          <button onClick={() => go('timeline')}>الخط الزمني</button>
          <button onClick={() => go('exhibition')}>المعرض الوثائقي</button>
          <button onClick={() => go('sources')}>المصادر</button>
          <button onClick={() => { setMuted(m => !m); if (!muted) audioRef.current?.pause() }} aria-label="كتم الصوت">{muted ? '🔇' : '🔊'}</button>
        </nav>
      </header>

      {tour.active && (
        <div className="tour-bar" role="status">
          <span>🎬 العرض التلقائي · {tourSteps[tour.step]?.label} · خطوة {tour.step + 1} من {tourSteps.length}</span>
          <div className="tour-progress"><i style={{ width: `${((tour.step + 1) / tourSteps.length) * 100}%` }} /></div>
          <button onClick={toggleTourPause}>{tour.paused ? '▶ استئناف' : '⏸ إيقاف مؤقت'}</button>
          <button onClick={stopTour}>✕ خروج</button>
        </div>
      )}

      {screen === 'menu' && (
        <main className="page">
          <section className="hero frame" id="menu-hero">
            <p className="eyebrow">{C.subtitle}</p>
            <h1>{C.title}</h1>
            <p className="question">{C.question}</p>
            <div className="ornament" aria-hidden><i /><span>❦</span><i /></div>
            <button className="tour-btn tour-btn-top" onClick={() => { setPw(''); setPwError(''); setPwOpen(true) }}>🎬 العرض التلقائي<small>هوتارو تتجول بك وتقرأ كل حاجة، من غير ما تضغط حاجة</small></button>
            <div className="door-wrap" aria-label={`باب المتحف يفتح تدريجيًا: ${doorOpen} من 3 قاعات`}>
              <div className="door">
                <div className="door-leaf right" style={{ transform: `rotateY(${-doorOpen * 26}deg)` }}><i /><i /><i /></div>
                <div className="door-light" style={{ opacity: 0.25 + doorOpen * 0.25 }} />
                <div className="door-leaf left" style={{ transform: `rotateY(${doorOpen * 26}deg)` }}><i /><i /><i /></div>
              </div>
              <p>باب المتحف يفتح تدريجيًا: {doorOpen} من 3 قاعات</p>
            </div>
            {guide}
            <div className="hall-cards">
              {C.halls.map((h, i) => (
                <button key={h.id} className="hall-card" onClick={() => go('hall', i)}>
                  <span className="hall-num">{h.num}</span><b>{h.name}</b>
                  <small>{visited.includes(h.id) ? '✓ تمت زيارتها' : 'اضغط للدخول'}</small>
                </button>
              ))}
            </div>
            <div className="menu-actions">
              <button onClick={() => go('timeline')}>🕰 الخط الزمني · 18 حدثًا</button>
              <button onClick={() => go('exhibition')}>🏛 المعرض الوثائقي</button>
              <button onClick={() => go('verdict')}>⚖ الفكرة المركزية والحكم</button>
              <button onClick={() => go('sources')}>📚 سجل المصادر السبعة</button>
              <button onClick={() => go('credits')}>عن المتحف</button>
            </div>
          </section>
          <section className="frame" id="menu-start">
            <h2>نقطة الانطلاق: المجتمع المصري قبل 1919</h2>
            {C.introFacts.map((p, i) => <p key={i}>{p}</p>)}
            <table className="data"><tbody>{C.startingPoint.map(r => <tr key={r[0]}><th>{r[0]}</th><td>{r[1]}</td></tr>)}</tbody></table>
            <div className="legend"><b>دليل القراءة:</b> {C.readingGuide}</div>
          </section>
        </main>
      )}

      {screen === 'hall' && (() => { const h = C.halls[hallIdx]; return (
        <main className="page">
          <section className="frame">
            <p className="eyebrow">{h.num}</p>
            <h1>{h.heading}</h1>
            {guide}
            <div className="slider-box" id="hall-slider">
              <div className="slider-labels"><span>قبل 1919</span><span>بعد الثورة</span></div>
              <div className="slider-panels">
                <div className="panel before" style={{ clipPath: `inset(0 ${100 - slider}% 0 0)` }}>
                  <h3>قبل الثورة</h3>{h.before.map((p, i) => <p key={i}>{p}</p>)}
                </div>
                <div className="panel after">
                  <h3>بعد الثورة</h3>{h.after.map((p, i) => <p key={i}>{p}</p>)}
                </div>
              </div>
              <input type="range" min={0} max={100} value={slider} onChange={e => setSlider(Number(e.target.value))} aria-label="منزلق المقارنة قبل وبعد 1919" />
              <p className="slider-hint">حرّك المنزلق للمقارنة بين قبل الثورة وبعدها</p>
            </div>
            {h.quote && (
              <blockquote className="quote" id="hall-quote">
                {h.quote.en && <p dir="ltr" lang="en">“{h.quote.en}”</p>}
                <p>«{h.quote.ar}»</p>
                <footer>{h.quote.label}</footer>
                {h.quote.note && <p className="note">{h.quote.note}</p>}
              </blockquote>
            )}
            {h.extraTable && (
              <div className="data-box" id="hall-table"><h3>{h.extraTable.title}</h3>
                <table className="data"><tbody>{h.extraTable.rows.map(r => <tr key={r[0]}><th>{r[0]}</th><td>{r[1]}</td></tr>)}</tbody></table>
                <p className="note">{h.extraTable.note}</p></div>
            )}
            {h.analysis && <div className="analysis" id="hall-analysis">{h.analysis}</div>}
            <div className="pager">
              <button onClick={() => go('menu')}>→ عودة للرئيسية</button>
              {hallIdx < 2
                ? <button className="primary" onClick={() => go('hall', hallIdx + 1)}>القاعة التالية: {C.halls[hallIdx + 1].name} ←</button>
                : <button className="primary" onClick={() => go('timeline')}>إلى الخط الزمني ←</button>}
            </div>
          </section>
        </main>) })()}

      {screen === 'timeline' && (
        <main className="page"><section className="frame">
          <p className="eyebrow">المعرض الوثائقي · د</p>
          <h1>الخط الزمني: من الحماية إلى حق المرأة في الانتخاب</h1>
          {guide}
          <ol className="timeline" id="timeline-list">
            {C.timeline.map((ev, i) => (
              <li key={i} id={`event-${i}`} className={openEvent === i ? 'open' : ''}>
                <button onClick={() => setOpenEvent(openEvent === i ? null : i)}>
                  <span className="tl-num">{i + 1}</span><b>{ev[0]}</b>
                </button>
                {openEvent === i && <p>{ev[1]}</p>}
              </li>
            ))}
          </ol>
          <p className="note">{C.geographyNote}</p>
          <div className="pager"><button onClick={() => go('menu')}>→ الرئيسية</button><button className="primary" onClick={() => go('exhibition')}>المعرض الوثائقي ←</button></div>
        </section></main>
      )}

      {screen === 'exhibition' && (
        <main className="page"><section className="frame">
          <p className="eyebrow">أدلة البحث وحدودها</p>
          <h1>المعرض الوثائقي</h1>
          {guide}
          <p>{C.exhibitionIntro}</p>
          <h2>أ — الصور التاريخية</h2>
          {C.documents.map(d => (
            <article key={d.id} className="doc" id={d.id}>
              <img src={d.photo === 'crowd' ? photoCrowd : photoWomen} alt={d.caption} />
              <p className="caption">{d.caption}</p>
              <p className="card-line">{d.card}</p>
              <table className="data"><tbody>{d.rows.map(r => <tr key={r[0]}><th>{r[0]}</th><td>{r[1]}</td></tr>)}</tbody></table>
              <a href={d.link} target="_blank" rel="noreferrer" dir="ltr">{d.link}</a>
            </article>
          ))}
          <h2>ب — الوثائق السياسية والدستورية</h2>
          <article className="doc" id="doc-constitution">
            <h3>وثيقة ٣ — مواد مختارة من دستور 1923</h3>
            <table className="data articles"><thead><tr><th>المادة</th><th>النص الحرفي (إنجليزية المصدر)</th><th>الترجمة العربية</th></tr></thead>
              <tbody>{C.constitutionArticles.map(r => <tr key={r[0]}><th>{r[0]}</th><td dir="ltr" lang="en">{r[1]}</td><td>{r[2]}</td></tr>)}</tbody></table>
            <p className="note">{C.constitutionNote}</p>
          </article>
          <article className="doc" id="doc-declaration">
            <h3>{C.declarationDoc.title}</h3>
            <p className="card-line">{C.declarationDoc.card}</p>
            <table className="data"><tbody>{C.declarationDoc.rows.map(r => <tr key={r[0]}><th>{r[0]}</th><td>{r[1]}</td></tr>)}</tbody></table>
          </article>
          <h2>ج — المرأة والمشاركة الشعبية</h2>
          <article className="doc" id="doc-labour">
            <h3>{C.labourDoc.title}</h3>
            <blockquote className="quote"><p dir="ltr" lang="en">“{C.labourDoc.en}”</p><p>«{C.labourDoc.ar}»</p></blockquote>
            <p className="note">{C.labourDoc.note}</p>
          </article>
          <div className="pager"><button onClick={() => go('menu')}>→ الرئيسية</button><button className="primary" onClick={() => go('verdict')}>الفكرة المركزية والحكم ←</button></div>
        </section></main>
      )}

      {screen === 'verdict' && (
        <main className="page"><section className="frame">
          <p className="eyebrow">اختبار الفكرة بالأدلة</p>
          <h1>الفكرة المركزية للبحث</h1>
          {guide}
          <blockquote className="quote big" id="verdict-idea"><p>«{C.centralIdea}»</p></blockquote>
          <p>لا يفترض البحث صحة هذه الفكرة سلفًا؛ بل يختبرها بالأدلة في خلاصته.</p>
          <h2 id="verdict-limits">{C.limits.heading}</h2>
          {C.limits.paras.map((p, i) => <p key={i}>{p}</p>)}
          <blockquote className="quote"><p dir="ltr" lang="en">“{C.limits.quote.en}”</p><p>«{C.limits.quote.ar}»</p><footer>{C.limits.quote.label}</footer></blockquote>
          <h2 id="verdict-table">مقارنة قبل/بعد: ما الذي تغيّر؟</h2>
          <table className="data"><thead><tr><th>المحور</th><th>قبل 1919</th><th>بعد الثورة</th></tr></thead>
            <tbody>{C.beforeAfter.map(r => <tr key={r[0]}><th>{r[0]}</th><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody></table>
          <p className="note">جدول من إعداد الباحث من أدلة البحث.</p>
          <h2 id="verdict-impact">مستويات الأثر الثلاثة</h2>
          {C.impactLevels.map(l => <div key={l.h} className="data-box"><b>{l.h}:</b> {l.t}</div>)}
          <p>فالثورة لم تصنع كل ما جاء بعدها، لكنها غيّرت ما كان ممكنًا.</p>
          <h2>كيف تؤيد الأدلة الحكم؟</h2>
          <p>{C.evidenceSummary}</p>
          <div className="verdict-box" id="verdict-final"><h2>الخلاصة</h2><p>{C.verdict}</p></div>
          <div className="pager"><button onClick={() => go('menu')}>→ الرئيسية</button><button className="primary" onClick={() => go('sources')}>سجل المصادر ←</button></div>
        </section></main>
      )}

      {screen === 'sources' && (
        <main className="page"><section className="frame">
          <p className="eyebrow">سبعة مصادر، قليلة وجيدة</p>
          <h1>سجل المصادر</h1>
          {guide}
          <p id="sources-intro">{C.sourcesIntro}</p>
          <div className="legend"><b>منهجية البحث:</b> {C.methodology}</div>
          {C.sources.map(s => (
            <article key={s.n} className="source" id={`source-${s.n}`}>
              <span className="source-num">[{s.n}]</span>
              <h3>{s.title}</h3>
              <p className="card-line">{s.meta}</p>
              <p><b>ما يدعمه:</b> {s.supports}</p>
              <p><b>حالة التحقق وحدوده:</b> {s.verify}</p>
              {s.links.map(l => <p key={l}><a href={l} target="_blank" rel="noreferrer" dir="ltr">{l}</a></p>)}
            </article>
          ))}
          <h2 id="sources-photo">مصادر الصور</h2>
          {C.photoSources.map((p, i) => <p key={i} className="note">{p}</p>)}
          <div className="verdict-box"><p>{C.closingLimits}</p></div>
          <div className="pager"><button onClick={() => go('menu')}>→ الرئيسية</button></div>
        </section></main>
      )}

      {screen === 'credits' && (
        <main className="page"><section className="frame credits" id="credits-main">
          <Emblem className="credits-emblem" />
          <h1>عن المتحف</h1>
          <p>متحف 1919 التفاعلي هو الرفيق الرقمي لبحث «{C.title}» — {C.subtitle}.</p>
          <p>تصميم وتطوير <b dir="ltr">Abd Al-Rahman Hisham</b>، وبمرافقة هوتارو حارسة المتحف.</p>
          <p className="note">كل محتوى تاريخي هنا من البحث نفسه ومصادره السبعة؛ وما اختلفت فيه المصادر مذكور اختلافه صراحة. الشعار وصورة هوتارو عملان فنيان حديثان، وليسا صورتين تاريخيتين.</p>
          <div className="pager"><button onClick={() => go('menu')}>→ الرئيسية</button></div>
        </section></main>
      )}

      <footer className="footer">
        <Emblem className="footer-emblem" />
        <span>متحف 1919 التفاعلي · تصميم وتطوير عبدالرحمن هشام</span>
      </footer>

      {pwOpen && (
        <div className="modal-backdrop" onClick={() => setPwOpen(false)}>
          <form className="modal" onSubmit={submitPw} onClick={e => e.stopPropagation()}>
            <p className="eyebrow">وضع العرض للجنة</p>
            <h2>العرض التلقائي</h2>
            <label>كلمة السر
              <input type="password" dir="ltr" autoFocus value={pw} onChange={e => setPw(e.target.value)} aria-label="كلمة السر" />
            </label>
            {pwError && <p className="error" role="alert">{pwError}</p>}
            <div className="modal-actions">
              <button type="button" onClick={() => setPwOpen(false)}>إلغاء</button>
              <button type="submit" className="primary">بدء العرض</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
