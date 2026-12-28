import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import './YearArchive.css'

const categories = [
  {
    id: 'music',
    name: 'Music',
    symbol: '♫',
    description: 'The songs and albums that soundtracked your year.',
    award: 'Album of the Year'
  },
  {
    id: 'books',
    name: 'Books',
    symbol: '▤',
    description: 'Stories and words that stayed with you.',
    award: 'Book of the Year'
  },
  {
    id: 'movies',
    name: 'Movies',
    symbol: '▣',
    description: 'Films you watched and loved.',
    award: 'Movie of the Year'
  },
  {
    id: 'tv',
    name: 'TV Shows',
    symbol: '▹',
    description: 'The worlds you kept coming back to.',
    award: 'Series of the Year'
  }
]

const trendPresets = [
  'On repeat',
  'Comfort listens',
  'A year of discoveries',
  'Soundtrack of the year',
  'A little bit of everything'
]

const emptyForm = {
  title: '',
  creator: '',
  external_link: '',
  cover_image: '',
  rating: '',
  personal_notes: ''
}

function YearArchive({ year, onBack }) {
  const [activeCategory, setActiveCategory] = useState('music')
  const [favourites, setFavourites] = useState([])
  const [awards, setAwards] = useState({})
  const [musicTrendLabel, setMusicTrendLabel] = useState('')
  const [trendChoice, setTrendChoice] = useState('')
  const [customTrend, setCustomTrend] = useState('')
  const [savingAward, setSavingAward] = useState(false)
  const [savingTrend, setSavingTrend] = useState(false)
  const [editingAward, setEditingAward] = useState(false)
  const [editingTrend, setEditingTrend] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState(null)

  const active = categories.find(category => category.id === activeCategory)
  const creatorLabel = {
    music: 'Artist',
    books: 'Author',
    movies: 'Director',
    tv: 'Creator'
  }

  useEffect(() => {
    if (!year?.id) return
    fetchFavourites()
  }, [year?.id, activeCategory])

  useEffect(() => {
    if (!year?.id) return
    fetchYearFeatures()
  }, [year?.id])

  async function fetchFavourites() {
    if (!year?.id) return

    setLoading(true)
    setError('')

    const { data, error } = await supabase
      .from('favourites')
      .select('*')
      .eq('year_id', year.id)
      .eq('category', activeCategory)
      .order('created_at', { ascending: false })

    if (error) {
      setError(error.message)
    } else {
      setFavourites(data || [])
    }

    setLoading(false)
  }

  async function fetchYearFeatures() {
    const [yearResult, awardResult] = await Promise.all([
      supabase
        .from('years')
        .select('music_trend_label')
        .eq('id', year.id)
        .single(),
      supabase
        .from('year_awards')
        .select('category, favourite_id')
        .eq('year_id', year.id)
    ])

    if (yearResult.error) {
      setError(yearResult.error.message)
    } else {
      const label = yearResult.data?.music_trend_label || ''
      setMusicTrendLabel(label)
      if (trendPresets.includes(label)) {
        setTrendChoice(label)
        setCustomTrend('')
      } else if (label) {
        setTrendChoice('Custom')
        setCustomTrend(label)
      } else {
        setTrendChoice('')
        setCustomTrend('')
      }
    }

    if (awardResult.error) {
      setError(awardResult.error.message)
    } else {
      const nextAwards = {}
      ;(awardResult.data || []).forEach(item => {
        nextAwards[item.category] = item.favourite_id
      })
      setAwards(nextAwards)
    }
  }

  function updateForm(event) {
    setForm({
      ...form,
      [event.target.name]: event.target.value
    })
  }

  function resetForm() {
    setForm(emptyForm)
    setEditingId(null)
    setShowForm(false)
    setError('')
  }

  async function addFavourite(event) {
    event.preventDefault()
    setSaving(true)
    setError('')

    const {
      data: { user },
      error: userError
    } = await supabase.auth.getUser()

    if (userError || !user) {
      setError('Please log in again to add a favourite.')
      setSaving(false)
      return
    }

    const newFavourite = {
      year_id: year.id,
      user_id: user.id,
      category: activeCategory,
      title: form.title.trim(),
      creator: form.creator.trim() || null,
      external_link: form.external_link.trim() || null,
      cover_image: form.cover_image.trim() || null,
      rating: form.rating === '' ? null : Number(form.rating),
      personal_notes: form.personal_notes.trim() || null
    }

    const { error } = await supabase
      .from('favourites')
      .insert([newFavourite])

    if (error) {
      setError(error.message)
    } else {
      resetForm()
      await fetchFavourites()
    }

    setSaving(false)
  }

  function startEditing(item) {
    setForm({
      title: item.title || '',
      creator: item.creator || '',
      external_link: item.external_link || '',
      cover_image: item.cover_image || '',
      rating: item.rating ?? '',
      personal_notes: item.personal_notes || ''
    })

    setEditingId(item.id)
    setShowForm(true)
    setError('')

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function updateFavourite(event) {
    event.preventDefault()
    setSaving(true)
    setError('')

    const updatedFavourite = {
      title: form.title.trim(),
      creator: form.creator.trim() || null,
      external_link: form.external_link.trim() || null,
      cover_image: form.cover_image.trim() || null,
      rating: form.rating === '' ? null : Number(form.rating),
      personal_notes: form.personal_notes.trim() || null
    }

    const { error } = await supabase
      .from('favourites')
      .update(updatedFavourite)
      .eq('id', editingId)
      .eq('year_id', year.id)

    if (error) {
      setError(error.message)
    } else {
      resetForm()
      await fetchFavourites()
    }

    setSaving(false)
  }

  async function deleteFavourite(id) {
    const confirmed = window.confirm('Are you sure you want to delete this favourite?')
    if (!confirmed) return

    const { error } = await supabase
      .from('favourites')
      .delete()
      .eq('id', id)
      .eq('year_id', year.id)

    if (error) {
      setError(error.message)
    } else {
      setFavourites(current => current.filter(item => item.id !== id))
      if (awards[activeCategory] === id) {
        setAwards(current => {
          const next = { ...current }
          delete next[activeCategory]
          return next
        })
      }
    }
  }

  async function saveAward(favouriteId) {
    setSavingAward(true)
    setError('')

    let result
    if (!favouriteId) {
      result = await supabase
        .from('year_awards')
        .delete()
        .eq('year_id', year.id)
        .eq('category', activeCategory)
    } else {
      result = await supabase
        .from('year_awards')
        .upsert(
          {
            year_id: year.id,
            category: activeCategory,
            favourite_id: favouriteId
          },
          { onConflict: 'year_id,category' }
        )
    }

    if (result.error) {
      setError(result.error.message)
    } else {
      setAwards(current => {
        const next = { ...current }
        if (favouriteId) next[activeCategory] = favouriteId
        else delete next[activeCategory]
        return next
      })
      setEditingAward(false)
    }

    setSavingAward(false)
  }

  async function saveMusicTrend() {
    const label = trendChoice === 'Custom' ? customTrend.trim() : trendChoice
    setSavingTrend(true)
    setError('')

    const { error } = await supabase
      .from('years')
      .update({ music_trend_label: label || null })
      .eq('id', year.id)

    if (error) {
      setError(error.message)
    } else {
      setMusicTrendLabel(label)
      setEditingTrend(false)
    }

    setSavingTrend(false)
  }

  if (!year?.id) {
    return (
      <div className="year-archive-error">
        <p>We couldn't open this year. Please go back and select a year again.</p>
        <button className="back-button" onClick={onBack}>← All years</button>
      </div>
    )
  }

  const featuredFavourite = favourites.find(item => item.id === awards[activeCategory])
  const regularFavourites = favourites.filter(item => item.id !== awards[activeCategory])

  return (
    <div
      className="year-archive"
      style={{ '--year-color': year.color || year.colour || '#B9F56B' }}
    >
      <header className="archive-nav">
        <button className="back-button" onClick={onBack}>← All years</button>
        <span className="archive-brand">everyearincolor</span>
      </header>

      <section className="archive-hero">
        <p className="archive-eyebrow">YOUR YEAR IN REVIEW</p>
        <h1>{year.year}</h1>
        <p className="archive-subtitle">A little collection of everything that made this year yours.</p>
        <div className="archive-color-line" />
      </section>

      <section className="collection-section">
        <div className="collection-heading">
          <div>
            <p className="archive-eyebrow">THE COLLECTION</p>
            <h2>Your favourites</h2>
          </div>
        </div>

        <div className="category-tabs">
          {categories.map(category => (
            <button
              key={category.id}
              className={`category-tab ${activeCategory === category.id ? 'active' : ''}`}
              onClick={() => {
                setActiveCategory(category.id)
                resetForm()
              }}
            >
              <span className="category-symbol">{category.symbol}</span>
              {category.name}
            </button>
          ))}
        </div>

        <div className="category-content">
          <div className="category-intro">
            <span className="category-large-symbol">{active.symbol}</span>
            <div>
              <h3>{active.name}</h3>
              <p>{active.description}</p>
            </div>
          </div>

          {activeCategory === 'music' && musicTrendLabel && !editingTrend && (
            <section className="music-trend-panel saved-trend-summary">
              <p className="archive-eyebrow">YOUR LISTENING PERSONALITY</p>
              <h3>This year's music mood: {musicTrendLabel}</h3>
              <button className="edit-favourite-button" onClick={() => setEditingTrend(true)}>Change label</button>
            </section>
          )}

          {activeCategory === 'music' && (!musicTrendLabel || editingTrend) && (
            <section className="music-trend-panel">
              <div>
                <p className="archive-eyebrow">YOUR LISTENING PERSONALITY</p>
                <h3>What did music feel like this year?</h3>
              </div>
              <div className="music-trend-controls">
                <select
                  value={trendChoice}
                  onChange={event => setTrendChoice(event.target.value)}
                >
                  <option value="">Choose a listening-trends label</option>
                  {trendPresets.map(label => (
                    <option key={label} value={label}>{label}</option>
                  ))}
                  <option value="Custom">Write my own</option>
                </select>
                {trendChoice === 'Custom' && (
                  <input
                    value={customTrend}
                    onChange={event => setCustomTrend(event.target.value)}
                    placeholder="Your own listening-trends label"
                    maxLength={80}
                  />
                )}
                <button
                  className="save-favourite-button"
                  onClick={saveMusicTrend}
                  disabled={savingTrend || (trendChoice === 'Custom' && !customTrend.trim())}
                >
                  {savingTrend ? 'Saving...' : 'Save label'}
                </button>
              </div>
              {musicTrendLabel && (
                <p className="saved-music-trend">This year's music mood: <strong>{musicTrendLabel}</strong></p>
              )}
            </section>
          )}

          {(!awards[activeCategory] || editingAward) && (
          <section className="award-selector-panel">
            <div>
              <p className="archive-eyebrow">A YEARLY HIGHLIGHT</p>
              <h3>{active.award}</h3>
              <p>Choose one favourite to feature in a larger golden card.</p>
            </div>
            <select
              value={awards[activeCategory] || ''}
              onChange={event => saveAward(event.target.value)}
              disabled={savingAward || favourites.length === 0}
            >
              <option value="">{favourites.length ? 'Choose from your favourites' : 'Add a favourite first'}</option>
              {favourites.map(item => (
                <option key={item.id} value={item.id}>{item.title}</option>
              ))}
            </select>
          </section>
          )}

          <button
            className="add-favourite-button"
            onClick={() => {
              if (showForm) {
                resetForm()
              } else {
                setForm(emptyForm)
                setEditingId(null)
                setShowForm(true)
                setError('')
              }
            }}
          >
            {showForm ? '− Close form' : '+ Add favourite'}
          </button>

          {showForm && (
            <form className="favourite-form" onSubmit={editingId ? updateFavourite : addFavourite}>
              <h3>{editingId ? 'Edit favourite' : `Add to your ${active.name.toLowerCase()} collection`}</h3>
              <label>
                Title *
                <input
                  name="title"
                  value={form.title}
                  onChange={updateForm}
                  placeholder={`Enter ${activeCategory === 'music' ? 'song or album' : activeCategory === 'tv' ? 'show' : active.name.slice(0, -1)}`}
                  required
                />
              </label>
              <label>
                {creatorLabel[activeCategory]}
                <input
                  name="creator"
                  value={form.creator}
                  onChange={updateForm}
                  placeholder={`Enter ${creatorLabel[activeCategory].toLowerCase()} name`}
                />
              </label>
              <label>
                Link
                <input name="external_link" type="url" value={form.external_link} onChange={updateForm} placeholder="https://..." />
              </label>
              <label>
                Image URL
                <input name="cover_image" type="url" value={form.cover_image} onChange={updateForm} placeholder="Paste an image URL" />
              </label>
              <label>
                Rating (out of 5)
                <input name="rating" type="number" min="0" max="5" step="0.5" value={form.rating} onChange={updateForm} placeholder="e.g. 4.5" />
              </label>
              <label>
                Your notes
                <textarea name="personal_notes" value={form.personal_notes} onChange={updateForm} placeholder="Why did this become one of your favourites?" rows="4" />
              </label>
              <div className="favourite-form-actions">
                <button type="submit" className="save-favourite-button" disabled={saving}>
                  {saving ? 'Saving...' : editingId ? 'Update favourite' : 'Save favourite'}
                </button>
                {editingId && (
                  <button type="button" className="edit-favourite-button" onClick={resetForm} disabled={saving}>Cancel</button>
                )}
              </div>
            </form>
          )}

          {error && <p className="archive-error">{error}</p>}

          {loading ? (
            <p className="collection-status">Loading your collection...</p>
          ) : favourites.length === 0 ? (
            <div className="empty-collection">
              <span className="empty-symbol">{active.symbol}</span>
              <h3>Nothing here just yet.</h3>
              <p>Your {active.name.toLowerCase()} favourites will live here.</p>
            </div>
          ) : (
            <>
              {featuredFavourite && (
                <article className="featured-award-card">
                  <div className="featured-award-artwork">
                    {featuredFavourite.cover_image ? (
                      <img src={featuredFavourite.cover_image} alt={featuredFavourite.title} />
                    ) : (
                      <div className="featured-award-placeholder">{active.symbol}</div>
                    )}
                  </div>
                  <div className="featured-award-details">
                    <span className="featured-award-badge">✦ {active.award}</span>
                    <h2>{featuredFavourite.title}</h2>
                    {featuredFavourite.creator && <p>{featuredFavourite.creator}</p>}
                    {featuredFavourite.rating !== null && featuredFavourite.rating !== undefined && (
                      <p className="featured-award-rating">★ {featuredFavourite.rating}/5</p>
                    )}
                    {featuredFavourite.personal_notes && <p className="featured-award-notes">{featuredFavourite.personal_notes}</p>}
                    {featuredFavourite.external_link && (
                      <a href={featuredFavourite.external_link} target="_blank" rel="noreferrer">Open link ↗</a>
                    )}
                    <div className="favourite-card-actions">
                      <button className="edit-favourite-button" onClick={() => setEditingAward(true)}>Change {active.award}</button>
                      <button className="edit-favourite-button" onClick={() => startEditing(featuredFavourite)}>Edit</button>
                      <button className="delete-favourite-button" onClick={() => deleteFavourite(featuredFavourite.id)}>Delete</button>
                    </div>
                  </div>
                </article>
              )}

              {regularFavourites.length > 0 && (
                <div className="favourites-grid">
                  {regularFavourites.map(item => (
                    <article className="favourite-card" key={item.id}>
                      {item.cover_image ? (
                        <img className="favourite-cover" src={item.cover_image} alt={item.title} />
                      ) : (
                        <div className="favourite-cover-placeholder">{active.symbol}</div>
                      )}
                      <div className="favourite-card-details">
                        <h3>{item.title}</h3>
                        {item.creator && <p className="favourite-creator">{item.creator}</p>}
                        {item.rating !== null && item.rating !== undefined && <p className="favourite-rating">★ {item.rating}/5</p>}
                        {item.personal_notes && <p className="favourite-notes">{item.personal_notes}</p>}
                        {item.external_link && <a href={item.external_link} target="_blank" rel="noreferrer">Open link ↗</a>}
                        <div className="favourite-card-actions">
                          <button className="edit-favourite-button" onClick={() => startEditing(item)}>Edit</button>
                          <button className="delete-favourite-button" onClick={() => deleteFavourite(item.id)}>Delete</button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  )
}

export default YearArchive
