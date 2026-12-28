import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import './Trends.css'

const roleInfo = {
  artist: { title: 'Artists', singular: 'artist', symbol: '♫' },
  author: { title: 'Authors', singular: 'author', symbol: '▤' },
  director: { title: 'Directors', singular: 'director', symbol: '▣' },
  creator: { title: 'Creators', singular: 'creator', symbol: '✦' },
  actor: { title: 'Actors', singular: 'actor', symbol: '◉' }
}

function getTrendLabel(years, appearances, latestYear) {
  const sortedYears = [...years].sort((a, b) => a - b)
  const hasGapAndReturn = sortedYears.some(
    (year, index) => index > 0 && year - sortedYears[index - 1] > 1
  )

  const latestYearAppearances = appearances.filter(
    item => item.year === latestYear
  ).length

  if (sortedYears.length >= 3) return 'A Constant'
  if (hasGapAndReturn && sortedYears[sortedYears.length - 1] === latestYear) {
    return 'Rediscovered'
  }
  if (latestYearAppearances >= 2) return 'Current Obsession'
  if (sortedYears.length >= 2) return 'Recurring Favourite'
  if (sortedYears.length === 1 && sortedYears[0] === latestYear) {
    return 'New Favourite'
  }
  return 'New Favourite'
}

export default function Trends({ onBack }) {
  const [rows, setRows] = useState([])
  const [years, setYears] = useState([])
  const [filterYear, setFilterYear] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    loadTrends()
  }, [])

  async function loadTrends() {
    setLoading(true)
    setError('')

    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError || !userData.user) {
      setError('Please log in again to view your trends.')
      setLoading(false)
      return
    }

    const [peopleResult, yearsResult] = await Promise.all([
      supabase
        .from('favourite_people')
        .select(`
          id,
          role,
          person:people(id, name),
          favourite:favourites(id, title, category, rating, year_id)
        `),
      supabase
        .from('years')
        .select('id, year')
        .eq('user_id', userData.user.id)
        .order('year', { ascending: true })
    ])

    if (peopleResult.error) {
      setError(peopleResult.error.message)
      setLoading(false)
      return
    }

    if (yearsResult.error) {
      setError(yearsResult.error.message)
      setLoading(false)
      return
    }

    const yearLookup = new Map(
      (yearsResult.data || []).map(item => [item.id, item.year])
    )

    const normalized = (peopleResult.data || [])
      .filter(item => item.person && item.favourite)
      .map(item => ({
        personId: item.person.id,
        name: item.person.name,
        role: item.role,
        favouriteId: item.favourite.id,
        title: item.favourite.title,
        category: item.favourite.category,
        rating: item.favourite.rating === null ? null : Number(item.favourite.rating),
        year: yearLookup.get(item.favourite.year_id)
      }))
      .filter(item => item.year !== undefined)

    setRows(normalized)
    setYears(yearsResult.data || [])
    setLoading(false)
  }

  const latestYear = years.length
    ? Math.max(...years.map(item => item.year))
    : null

  const people = useMemo(() => {
    const groups = new Map()

    rows.forEach(row => {
      const key = `${row.personId}:${row.role}`
      if (!groups.has(key)) {
        groups.set(key, {
          id: key,
          personId: row.personId,
          name: row.name,
          role: row.role,
          appearances: [],
          years: new Set(),
          ratings: []
        })
      }

      const person = groups.get(key)
      person.appearances.push(row)
      person.years.add(row.year)
      if (row.rating !== null && Number.isFinite(row.rating)) {
        person.ratings.push(row.rating)
      }
    })

    return [...groups.values()].map(person => {
      const allYears = [...person.years].sort((a, b) => a - b)
      const average = person.ratings.length
        ? person.ratings.reduce((sum, rating) => sum + rating, 0) / person.ratings.length
        : null

      return {
        ...person,
        years: allYears,
        count: person.appearances.length,
        average,
        trend: getTrendLabel(allYears, person.appearances, latestYear)
      }
    }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  }, [rows, latestYear])

  const visiblePeople = useMemo(() => {
    if (filterYear === 'all') return people
    return people
      .map(person => {
        const appearances = person.appearances.filter(
          item => String(item.year) === filterYear
        )
        const ratings = appearances
          .map(item => item.rating)
          .filter(rating => rating !== null && Number.isFinite(rating))
        const average = ratings.length
          ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
          : null

        return {
          ...person,
          appearances,
          count: appearances.length,
          average
        }
      })
      .filter(person => person.count > 0)
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  }, [people, filterYear])

  const totalAppearances = visiblePeople.reduce(
    (sum, person) => sum + person.count, 0
  )
  const uniquePeople = visiblePeople.length
  const recurringPeople = visiblePeople.filter(
    person => person.years.length > 1
  ).length

  return (
    <main className="trends-page">
      <nav className="trends-nav">
        <button className="trends-back-button" onClick={onBack}>← Your archive</button>
        <span className="trends-brand">everyearincolor<span>.</span></span>
      </nav>

      <header className="trends-hero">
        <p className="trends-eyebrow">THE BIGGER PICTURE</p>
        <h1>Your taste,<br /><span>over time.</span></h1>
        <p>A look at the people who kept finding their way into your favourites.</p>
        <div className="trends-filter">
          <label htmlFor="trends-year-filter">VIEW</label>
          <select
            id="trends-year-filter"
            value={filterYear}
            onChange={event => setFilterYear(event.target.value)}
          >
            <option value="all">All time</option>
            {years.map(item => (
              <option key={item.id} value={String(item.year)}>{item.year}</option>
            ))}
          </select>
        </div>
      </header>

      {error && <p className="trends-error">{error}</p>}

      {loading ? (
        <p className="trends-status">Gathering your history...</p>
      ) : (
        <>
          <section className="trends-stats">
            <article className="trends-stat-card">
              <span>PEOPLE IN YOUR COLLECTION</span>
              <strong>{uniquePeople}</strong>
            </article>
            <article className="trends-stat-card">
              <span>FAVOURITE APPEARANCES</span>
              <strong>{totalAppearances}</strong>
            </article>
            <article className="trends-stat-card">
              <span>RETURNING ACROSS YEARS</span>
              <strong>{recurringPeople}</strong>
            </article>
          </section>

          {visiblePeople.length === 0 ? (
            <section className="trends-empty">
              <span>✳</span>
              <h2>Your trends are waiting to emerge.</h2>
              <p>
                Add favourites with artists, authors, directors or creators to
                start building your personal history. Actor trends will appear
                when actor relationships are added to your favourites.
              </p>
            </section>
          ) : (
            <section className="trends-groups">
              {Object.entries(roleInfo).map(([role, info]) => {
                const group = visiblePeople.filter(person => person.role === role)
                if (!group.length) return null

                return (
                  <section className="trend-role-section" key={role}>
                    <div className="trend-section-heading">
                      <div>
                        <p className="trends-eyebrow">{info.symbol} YOUR REPEATS</p>
                        <h2>{info.title}</h2>
                      </div>
                      <span>{group.length} {group.length === 1 ? 'person' : 'people'}</span>
                    </div>

                    <div className="trend-people-grid">
                      {group.map(person => (
                        <article className="trend-person-card" key={person.id}>
                          <div className="trend-person-top">
                            <span className="trend-role-symbol">{info.symbol}</span>
                            <span className="trend-count">
                              {person.count} {person.count === 1 ? 'appearance' : 'appearances'}
                            </span>
                          </div>
                          <h3>{person.name}</h3>
                          <span className={`trend-label trend-label-${person.trend.toLowerCase().replaceAll(' ', '-')}`}>
                            {person.trend}
                          </span>
                          <div className="trend-years">
                            <span>YEARS</span>
                            <p>{person.years.join(' · ')}</p>
                          </div>
                          <div className="trend-card-bottom">
                            <span>
                              {person.average === null
                                ? 'No ratings yet'
                                : `Average rating · ${person.average.toFixed(1)}/5`}
                            </span>
                          </div>
                          <div className="trend-appearance-list">
                            {person.appearances.map((appearance, index) => (
                              <div key={`${appearance.favouriteId}-${index}`}>
                                <span>{appearance.title}</span>
                                <small>{appearance.year}</small>
                              </div>
                            ))}
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                )
              })}
            </section>
          )}
        </>
      )}

      <footer className="trends-footer">everyearincolor · a record of what stayed</footer>
    </main>
  )
}
