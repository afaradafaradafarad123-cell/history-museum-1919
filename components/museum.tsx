'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import * as C from '@/lib/content'
import { hotaru, photoCrowd, photoWomen } from '@/lib/assets'
import { voiceClips } from '@/lib/voice'

type Screen = 'splash' | 'menu' | 'hall' | 'timeline' | 'exhibition' | 'verdict' | 'sources' | 'credits'
const TOUR_PASSWORD = 'abdo'

/* Historical emblem drawn entirely in SVG — crescent and cross of 1919
   inside an ornate arched medallion with laurel branches. No image file. */
function Emblem({ className = '' }: { className?: string }) {
  const leaves = [0, 1, 2, 3, 4, 5]
  return (
    <svg className={`emblem ${className}`} viewBox="0 0 200 200" role="img" aria-label="شعار متحف 1919: الهلال والصليب">
      <defs>
        <radialGradient id="emblem-bg" cx="50%" cy="38%" r="75%">
          <stop offset="0%" stopColor="#1d3a66" />
          <stop offset="62%" stopColor="#0e2447" />
          <stop offset="100%" stopColor="#081831" />
        </radialGradient>
        <linearGradient id="emblem-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f3d98b" />
          <stop offset="45%" stopColor="#c9a13b" />
          <stop offset="100%" stopColor="#8a6420" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="97" fill="url(#emblem-bg)" stroke="url(#emblem-gold)" strokeWidth="3" />
      <circle cx="100" cy="100" r="90" fill="none" stroke="#c9a13b" strokeWidth="1.4" strokeDasharray="0.1 6.2" strokeLinecap="round" />
      <circle cx="100" cy="100" r="84" fill="none" stroke="url(#emblem-gold)" strokeWidth="1.6" />
      {/* sun rays behind the arch */}
      {Array.from({ length: 12 }).map((_, i) => (
        <line key={i} x1="100" y1="100" x2={100 + 78 * Math.cos((i * Math.PI) / 6)} y2={100 + 78 * Math.sin((i * Math.PI) / 6)}
          stroke="#c9a13b" strokeWidth="1" opacity="0.22" />
      ))}
      {/* ornate arch */}
      <path d="M52 158 L52 92 Q52 52 100 34 Q148 52 148 92 L148 158" fill="none" stroke="url(#emblem-gold)" strokeWidth="3" />
      <path d="M59 158 L59 94 Q59 58 100 42 Q141 58 141 94 L141 158" fill="none" stroke="#c9a13b" strokeWidth="1.2" opacity="0.8" />
      <circle cx="100" cy="34" r="4" fill="url(#emblem-gold)" />
      <circle cx="52" cy="158" r="3.4" fill="url(#emblem-gold)" />
      <circle cx="148" cy="158" r="3.4" fill="url(#emblem-gold)" />
      {/* crescent */}
      <path d="M124 62 A40 40 0 1 0 124 138 A31 31 0 1 1 124 62 Z" fill="url(#emblem-gold)" />
      {/* cross held within the crescent */}
      <g fill="#f6efdb" stroke="#8a6420" strokeWidth="1.4">
        <rect x="112" y="76" width="9" height="48" rx="2" />
        <rect x="100" y="90" width="33" height="9" rx="2" />
      </g>
      {/* star above */}
      <path d="M100 50 l2.6 5.6 6.1.7 -4.5 4.2 1.2 6 -5.4-3 -5.4 3 1.2-6 -4.5-4.2 6.1-.7 Z" fill="url(#emblem-gold)" />
      {/* laurel branches */}
      {leaves.map(i => (
        <g key={`l${i}`} fill="none" stroke="#c9a13b" strokeWidth="1.6">
          <ellipse cx={38 + i * 3.4} cy={150 - i * 11} rx="7.5" ry="3.4"
            transform={`rotate(${-52 + i * 9} ${38 + i * 3.4} ${150 - i * 11})`} />
          <ellipse cx={162 - i * 3.4} cy={150 - i * 11} rx="7.5" ry="3.4"
            transform={`rotate(${52 - i * 9} ${162 - i * 3.4} ${150 - i * 11})`} />
        </g>
      ))}
      {/* ribbon with the year */}
      <path d="M58 160 Q100 174 142 160 L142 176 Q100 190 58 176 Z" fill="#6e1f1f" stroke="url(#emblem-gold)" strokeWidth="1.8" />
      <text x="100" y="176" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontSize="17"
        fontWeight="700" letterSpacing="4" fill="#f3d98b">1919</text>
    </svg>
  )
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

  const bubbleText = screen === 'hall' ? C.halls[hallIdx].bubble
    : screen === 'timeline' ? C.narration.timeline
    : screen === 'exhibition' ? C.narration.exhibition
    : screen === 'verdict' ? C.narration.verdict
    : screen === 'sources' ? C.narration.sources
    : C.narration.intro
  const clipName = screen === 'hall' ? C.halls[hallIdx].clip
    : screen === 'timeline' ? 'timeline' : screen === 'exhibition' ? 'exhibition'
    : screen === 'verdict' ? 'verdict' : screen === 'sources' ? 'sources' : 'intro'
  const typed = useTypewriter(bubbleText, `${screen}-${hallIdx}-${bubbleKey}`)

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
  const replay = () => { unlockedRef.current = true; setBubbleKey(k => k + 1); playClip(clipName) }

  // ---- Presentation auto-tour ----
  const tourSteps: { screen: Screen; hall?: number; clip: string }[] = [
    { screen: 'menu', clip: 'intro' },
    { screen: 'hall', hall: 0, clip: 'hall1' },
    { screen: 'hall', hall: 1, clip: 'hall2' },
    { screen: 'hall', hall: 2, clip: 'hall3' },
    { screen: 'timeline', clip: 'timeline' },
    { screen: 'exhibition', clip: 'exhibition' },
    { screen: 'verdict', clip: 'verdict' },
    { screen: 'sources', clip: 'sources' },
  ]
  const runTourStep = useCallback((step: number) => {
    const s = tourSteps[step]
    if (!s) { setTour({ active: false, step: 0, paused: false }); return }
    go(s.screen, s.hall)
    playClip(s.clip, () => {
      setTour(state => {
        if (!state.active || state.paused) return state
        const next = step + 1
        if (next >= tourSteps.length) return { active: false, step: 0, paused: false }
        window.setTimeout(() => runTourStep(next), 60)
        return { ...state, step: next }
      })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go, playClip])
  const startTour = () => { unlockedRef.current = true; setTour({ active: true, step: 0, paused: false }); window.setTimeout(() => runTourStep(0), 80) }
  const stopTour = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current)
    audioRef.current?.pause()
    setTour({ active: false, step: 0, paused: false }); go('menu')
  }
  const toggleTourPause = () => {
    if (tour.paused) { setTour(t => ({ ...t, paused: false })); runTourStep(tour.step) }
    else { if (timerRef.current) window.clearTimeout(timerRef.current); audioRef.current?.pause(); setTour(t => ({ ...t, paused: true })) }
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
          <span>🎬 العرض التلقائي · خطوة {tour.step + 1} من {tourSteps.length}</span>
          <div className="tour-progress"><i style={{ width: `${((tour.step + 1) / tourSteps.length) * 100}%` }} /></div>
          <button onClick={toggleTourPause}>{tour.paused ? '▶ استئناف' : '⏸ إيقاف مؤقت'}</button>
          <button onClick={stopTour}>✕ خروج</button>
        </div>
      )}

      {screen === 'menu' && (
        <main className="page">
          <section className="hero frame">
            <p className="eyebrow">{C.subtitle}</p>
            <h1>{C.title}</h1>
            <p className="question">{C.question}</p>
            <div className="ornament" aria-hidden><i /><span>❦</span><i /></div>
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
              <button className="tour-btn" onClick={() => { setPw(''); setPwError(''); setPwOpen(true) }}>🎬 العرض التلقائي<small>هوتارو تأخذك في جولة المتحف وتشرح كل قاعة</small></button>
              <button onClick={() => go('credits')}>عن المتحف</button>
            </div>
          </section>
          <section className="frame">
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
            <div className="slider-box">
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
              <blockquote className="quote">
                {h.quote.en && <p dir="ltr" lang="en">“{h.quote.en}”</p>}
                <p>«{h.quote.ar}»</p>
                <footer>{h.quote.label}</footer>
                {h.quote.note && <p className="note">{h.quote.note}</p>}
              </blockquote>
            )}
            {h.extraTable && (
              <div className="data-box"><h3>{h.extraTable.title}</h3>
                <table className="data"><tbody>{h.extraTable.rows.map(r => <tr key={r[0]}><th>{r[0]}</th><td>{r[1]}</td></tr>)}</tbody></table>
                <p className="note">{h.extraTable.note}</p></div>
            )}
            {h.analysis && <div className="analysis">{h.analysis}</div>}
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
          <ol className="timeline">
            {C.timeline.map((ev, i) => (
              <li key={i} className={openEvent === i ? 'open' : ''}>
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
            <article key={d.id} className="doc">
              <img src={d.photo === 'crowd' ? photoCrowd : photoWomen} alt={d.caption} />
              <p className="caption">{d.caption}</p>
              <p className="card-line">{d.card}</p>
              <table className="data"><tbody>{d.rows.map(r => <tr key={r[0]}><th>{r[0]}</th><td>{r[1]}</td></tr>)}</tbody></table>
              <a href={d.link} target="_blank" rel="noreferrer" dir="ltr">{d.link}</a>
            </article>
          ))}
          <h2>ب — الوثائق السياسية والدستورية</h2>
          <article className="doc">
            <h3>وثيقة ٣ — مواد مختارة من دستور 1923</h3>
            <table className="data articles"><thead><tr><th>المادة</th><th>النص الحرفي (إنجليزية المصدر)</th><th>الترجمة العربية</th></tr></thead>
              <tbody>{C.constitutionArticles.map(r => <tr key={r[0]}><th>{r[0]}</th><td dir="ltr" lang="en">{r[1]}</td><td>{r[2]}</td></tr>)}</tbody></table>
            <p className="note">{C.constitutionNote}</p>
          </article>
          <article className="doc">
            <h3>{C.declarationDoc.title}</h3>
            <p className="card-line">{C.declarationDoc.card}</p>
            <table className="data"><tbody>{C.declarationDoc.rows.map(r => <tr key={r[0]}><th>{r[0]}</th><td>{r[1]}</td></tr>)}</tbody></table>
          </article>
          <h2>ج — المرأة والمشاركة الشعبية</h2>
          <article className="doc">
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
          <blockquote className="quote big"><p>«{C.centralIdea}»</p></blockquote>
          <p>لا يفترض البحث صحة هذه الفكرة سلفًا؛ بل يختبرها بالأدلة في خلاصته.</p>
          <h2>{C.limits.heading}</h2>
          {C.limits.paras.map((p, i) => <p key={i}>{p}</p>)}
          <blockquote className="quote"><p dir="ltr" lang="en">“{C.limits.quote.en}”</p><p>«{C.limits.quote.ar}»</p><footer>{C.limits.quote.label}</footer></blockquote>
          <h2>مقارنة قبل/بعد: ما الذي تغيّر؟</h2>
          <table className="data"><thead><tr><th>المحور</th><th>قبل 1919</th><th>بعد الثورة</th></tr></thead>
            <tbody>{C.beforeAfter.map(r => <tr key={r[0]}><th>{r[0]}</th><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody></table>
          <p className="note">جدول من إعداد الباحث من أدلة البحث.</p>
          <h2>مستويات الأثر الثلاثة</h2>
          {C.impactLevels.map(l => <div key={l.h} className="data-box"><b>{l.h}:</b> {l.t}</div>)}
          <p>فالثورة لم تصنع كل ما جاء بعدها، لكنها غيّرت ما كان ممكنًا.</p>
          <h2>كيف تؤيد الأدلة الحكم؟</h2>
          <p>{C.evidenceSummary}</p>
          <div className="verdict-box"><h2>الخلاصة</h2><p>{C.verdict}</p></div>
          <div className="pager"><button onClick={() => go('menu')}>→ الرئيسية</button><button className="primary" onClick={() => go('sources')}>سجل المصادر ←</button></div>
        </section></main>
      )}

      {screen === 'sources' && (
        <main className="page"><section className="frame">
          <p className="eyebrow">سبعة مصادر، قليلة وجيدة</p>
          <h1>سجل المصادر</h1>
          {guide}
          <p>{C.sourcesIntro}</p>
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
          <h2>مصادر الصور</h2>
          {C.photoSources.map((p, i) => <p key={i} className="note">{p}</p>)}
          <div className="verdict-box"><p>{C.closingLimits}</p></div>
          <div className="pager"><button onClick={() => go('menu')}>→ الرئيسية</button></div>
        </section></main>
      )}

      {screen === 'credits' && (
        <main className="page"><section className="frame credits">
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
