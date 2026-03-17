import './i18'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const API_BASE = 'https://devkg.com/api/pages/jobs'

function formatCurrency(code, t) {
  const key = `currency_${String(code || '').toLowerCase()}`
  const translated = t(key)
  return translated !== key ? translated : String(code || '').toUpperCase()
}

function formatSalary(job, t) {
  const from = Number(job?.price_from || 0)
  const to = Number(job?.price_to || 0)
  const currency = formatCurrency(job?.currency, t)

  const range =
    from && to ? `${from.toLocaleString()}–${to.toLocaleString()}` :
    from ? `${from.toLocaleString()}+` :
    to ? `${to.toLocaleString()}` :
    t('salaryNegotiable')

  const cadence =
    job?.salary === 'hourly' ? t('salaryHourly') :
    job?.salary === 'monthly' ? t('salaryMonthly') :
    ''

  return { main: `${range}${range === t('salaryNegotiable') ? '' : ` ${currency}`}`, sub: cadence }
}

function safeInitials(text) {
  const s = String(text || '').trim()
  if (!s) return '?'
  const parts = s.split(/\s+/).filter(Boolean)
  const a = parts[0]?.[0] || ''
  const b = parts[1]?.[0] || ''
  return (a + b).toUpperCase() || s.slice(0, 1).toUpperCase()
}

function jobUrl(job) {
  const slug = job?.slug
  if (!slug) return null
  return `https://devkg.com/jobs/${slug}`
}

function SkeletonCard() {
  return (
    <div className="card skeleton" aria-hidden="true">
      <div className="cardInner">
        <div className="logo">
          <div className="logoFallback">••</div>
        </div>
        <div style={{ flex: 1 }}>
          <div className="skLine skLineLg" style={{ width: '74%' }} />
          <div className="skGap" />
          <div className="skLine" style={{ width: '46%' }} />
          <div className="skGap" />
          <div className="skLine" style={{ width: '62%' }} />
        </div>
        <div className="salary" style={{ minWidth: 140 }}>
          <div className="skLine skLineLg" style={{ width: '90%', marginLeft: 'auto' }} />
          <div className="skGap" />
          <div className="skLine" style={{ width: '70%', marginLeft: 'auto' }} />
        </div>
      </div>
      <div className="footerRow">
        <div className="skLine" style={{ width: 120 }} />
        <div className="skLine" style={{ width: 86 }} />
      </div>
    </div>
  )
}

function JobCard({ job, t }) {
  const salary = formatSalary(job, t)
  const url = jobUrl(job)
  const updated = job?.updated_at ? new Date(job.updated_at) : null
  const updatedText = updated && !Number.isNaN(updated.getTime())
    ? updated.toLocaleDateString()
    : null

  return (
    <div className="card">
      <div className="cardInner">
        <div className="logo">
          {job?.organization_icon ? (
            <img src={job.organization_icon} alt={job?.organization_name || 'Logo'} />
          ) : (
            <div className="logoFallback">{safeInitials(job?.organization_name)}</div>
          )}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 className="cardTitle">{job?.position || '—'}</h3>
          <p className="cardOrg">{job?.organization_name || '—'}</p>

          <div className="cardBadges">
            {job?.city ? <span className="badge">{t('city')}: {job.city}</span> : null}
            {job?.type ? <span className="badge">{t('type')}: {job.type}</span> : null}
          </div>
        </div>

        <div className="salary">
          <div className="salaryMain">{salary.main}</div>
          <div className="salarySub">{salary.sub || t('salary')}</div>
        </div>
      </div>

      <div className="footerRow">
        <span className="link linkMuted">
          {t('updated')}{updatedText ? `: ${updatedText}` : ''}
        </span>
        {url ? (
          <a className="link" href={url} target="_blank" rel="noreferrer">
            {t('open')} →
          </a>
        ) : (
          <span className="link linkMuted">—</span>
        )}
      </div>
    </div>
  )
}

async function fetchJobsPage({ page, signal }) {
  const url = new URL(API_BASE)
  url.searchParams.set('page', String(page))

  const res = await fetch(url.toString(), { signal })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (!data?.success) throw new Error('API returned success=false')

  const list = data?.result?.list
  const next = data?.result?.next

  return {
    list: Array.isArray(list) ? list : [],
    nextPage: typeof next === 'number' ? next : null,
  }
}

const App = () => {
  const { t, i18n } = useTranslation()

  const [page, setPage] = useState(2)
  const [nextPage, setNextPage] = useState(null)
  const [jobs, setJobs] = useState([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('loading') // loading | ready | error | loadingMore
  const [errorMsg, setErrorMsg] = useState('')

  const abortRef = useRef(null)

  const language = (i18n.resolvedLanguage || i18n.language || 'ru').split('-')[0]

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return jobs
    return jobs.filter((j) => {
      const hay = [
        j?.position,
        j?.organization_name,
        j?.city,
        j?.type,
      ].filter(Boolean).join(' ').toLowerCase()
      return hay.includes(q)
    })
  }, [jobs, query])

  const load = async ({ targetPage, mode }) => {
    abortRef.current?.abort?.()
    const controller = new AbortController()
    abortRef.current = controller

    setStatus(mode)
    setErrorMsg('')

    try {
      const { list, nextPage: np } = await fetchJobsPage({ page: targetPage, signal: controller.signal })
      setJobs((prev) => (mode === 'loadingMore' ? [...prev, ...list] : list))
      setNextPage(np)
      setPage(targetPage)
      setStatus('ready')
    } catch (e) {
      if (e?.name === 'AbortError') return
      setErrorMsg(e?.message || 'Unknown error')
      setStatus('error')
    }
  }

  useEffect(() => {
    load({ targetPage: 2, mode: 'loading' })
    return () => abortRef.current?.abort?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onChangeLanguage = (lng) => {
    i18n.changeLanguage(String(lng || '').toLowerCase())
  }

  const isLoading = status === 'loading'
  const isLoadingMore = status === 'loadingMore'
  const isError = status === 'error'

  return (
    <div className="app">
      <div className="container">
        <div className="topbar">
          <div className="brand">
            <h1 className="brandTitle">{t('appTitle')}</h1>
            <p className="brandSub">{t('appSubtitle')}</p>
          </div>

          <div className="toolbar">
            <div className="control" title={t('searchPlaceholder')}>
              <span style={{ color: 'rgba(169,180,208,.9)' }}>⌕</span>
              <input
                className="input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('searchPlaceholder')}
              />
            </div>

            <div className="control" title={t('language')}>
              <span style={{ color: 'rgba(169,180,208,.9)' }}>🌐</span>
              <select className="select" value={language} onChange={(e) => onChangeLanguage(e.target.value)}>
                <option value="en">EN</option>
                <option value="ru">RU</option>
                <option value="ky">KY</option>
              </select>
            </div>

            <button
              className="btn"
              onClick={() => load({ targetPage: page, mode: 'loading' })}
              disabled={isLoading || isLoadingMore}
            >
              {t('retry')}
            </button>
          </div>
        </div>

        <div className="metaRow">
          <span className="pill">
            <span className="pillStrong">{t('results')}:</span> {filtered.length}
          </span>
          <span className="pill">
            <span className="pillStrong">{t('page')}:</span> {page}
          </span>
        </div>

        {isError ? (
          <div className="state">
            <h2 className="stateTitle">{t('errorTitle')}</h2>
            <p className="stateText">{t('errorText')}</p>
            <p className="stateText" style={{ color: 'rgba(251,113,133,.92)' }}>{errorMsg}</p>
            <button className="btn btnPrimary" onClick={() => load({ targetPage: page, mode: 'loading' })}>
              {t('retry')}
            </button>
          </div>
        ) : null}

        {!isError && isLoading ? (
          <div className="grid" aria-busy="true" aria-label={t('loading')}>
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
        ) : null}

        {!isError && !isLoading && filtered.length === 0 ? (
          <div className="state">
            <h2 className="stateTitle">{t('emptyTitle')}</h2>
            <p className="stateText">{t('emptyText')}</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
              <button className="btn" onClick={() => setQuery('')}>{t('retry')}</button>
              <button
                className="btn btnPrimary"
                onClick={() => nextPage ? load({ targetPage: nextPage, mode: 'loadingMore' }) : null}
                disabled={!nextPage || isLoadingMore}
              >
                {isLoadingMore ? t('loadingMore') : t('loadNext')}
              </button>
            </div>
          </div>
        ) : null}

        {!isError && !isLoading && filtered.length > 0 ? (
          <>
            <div className="grid">
              {filtered.map((job) => (
                <JobCard key={job?.slug || `${job?.position}-${job?.created_at}`} job={job} t={t} />
              ))}
            </div>

            <div className="metaRow" style={{ marginTop: 16 }}>
              <span className="pill linkMuted">{isLoadingMore ? t('loadingMore') : ''}</span>
              <button
                className="btn btnPrimary"
                onClick={() => nextPage ? load({ targetPage: nextPage, mode: 'loadingMore' }) : null}
                disabled={!nextPage || isLoadingMore}
              >
                {isLoadingMore ? t('loadingMore') : t('loadNext')}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}

export default App
