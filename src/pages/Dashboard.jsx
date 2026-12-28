import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import YearArchive from './YearArchive'
import Trends from './Trends'
import './Dashboard.css'

export default function Dashboard() {
  const [years, setYears] = useState([])
  const [userId, setUserId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [selectedYear, setSelectedYear] = useState(null)
  const [showTrends, setShowTrends] = useState(false)
  const [error, setError] = useState('')

  const [formYear, setFormYear] = useState(String(new Date().getFullYear()))
  const [formColor, setFormColor] = useState('#B9F56B')

  useEffect(() => {
    const loadData = async () => {
      const { data, error } = await supabase.auth.getUser()

      if (error || !data.user) {
        setError('Please log in again.')
        setLoading(false)
        return
      }

      setUserId(data.user.id)
      await loadYears(data.user.id)
    }

    loadData()
  }, [])

  const loadYears = async (uid) => {
    const { data, error } = await supabase
      .from('years')
      .select('*')
      .eq('user_id', uid)
      .order('year', { ascending: true })

    if (error) {
      setError(error.message)
    } else {
      setYears((data || []).map(item => ({
        id: item.id,
        year: item.year,
        colour: item.color
      })))
    }

    setLoading(false)
  }

  const openAddForm = () => {
    setEditingId(null)
    setFormYear(String(new Date().getFullYear()))
    setFormColor('#B9F56B')
    setError('')
    setShowForm(true)
  }

  const openEditForm = (item) => {
    setEditingId(item.id)
    setFormYear(String(item.year))
    setFormColor(item.colour)
    setError('')
    setShowForm(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const yearNumber = Number(formYear)

    if (!Number.isInteger(yearNumber) || yearNumber < 1900 || yearNumber > 2100) {
      setError('Enter a valid year between 1900 and 2100.')
      return
    }

    setSaving(true)
    setError('')
    const yearData = { year: yearNumber, color: formColor }
    let result

    if (editingId) {
      result = await supabase
        .from('years')
        .update(yearData)
        .eq('id', editingId)
        .eq('user_id', userId)
    } else {
      result = await supabase
        .from('years')
        .insert({ ...yearData, user_id: userId })
    }

    if (result.error) {
      setError(
        result.error.code === '23505'
          ? 'This year already exists in your archive.'
          : result.error.message
      )
    } else {
      setShowForm(false)
      await loadYears(userId)
    }

    setSaving(false)
  }

  const handleDelete = async (id) => {
    const confirmed = window.confirm('Are you sure you want to delete this year?')
    if (!confirmed) return

    const { error } = await supabase
      .from('years')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)

    if (error) {
      setError(error.message)
    } else {
      setYears(prev => prev.filter(item => item.id !== id))
    }
  }

  if (loading) return <div className="loading">Loading your archive...</div>

  if (selectedYear) {
    return (
      <YearArchive
        year={selectedYear}
        onBack={() => setSelectedYear(null)}
      />
    )
  }

  if (showTrends) {
    return <Trends onBack={() => setShowTrends(false)} />
  }

  return (
    <div className="dashboard">
      <nav className="dashboard-nav">
        <h2>everyearincolor<span>.</span></h2>
        <div className="nav-actions">
          <button className="trends-nav-button" onClick={() => setShowTrends(true)}>
            ✳ Trends
          </button>
          <button className="add-year" onClick={openAddForm}>+ Add a year</button>
          <button className="logout-button" onClick={() => supabase.auth.signOut()}>
            Log out
          </button>
        </div>
      </nav>

      <section className="timeline-heading">
        <p className="eyebrow">YOUR PERSONAL ARCHIVE</p>
        <h1>Your years,<br /><span>your colours.</span></h1>
        <p>Every year has a story. Here's where yours live.</p>
      </section>

      {error && !showForm && <p className="dashboard-error">{error}</p>}

      {showForm && (
        <div className="year-form-container">
          <h2>{editingId ? 'Edit your year' : 'Add a new year'}</h2>
          <form onSubmit={handleSave} className="year-form">
            <label>Year</label>
            <input
              type="number"
              min="1900"
              max="2100"
              value={formYear}
              onChange={e => setFormYear(e.target.value)}
              required
            />
            <label>Choose your year's colour</label>
            <div className="colour-picker">
              <input type="color" value={formColor} onChange={e => setFormColor(e.target.value)} />
              <span>{formColor.toUpperCase()}</span>
            </div>
            {error && <p className="dashboard-error">{error}</p>}
            <div className="form-actions">
              <button
                type="button"
                className="cancel-button"
                onClick={() => { setShowForm(false); setError('') }}
              >
                Cancel
              </button>
              <button type="submit" className="add-year" disabled={saving}>
                {saving ? 'Saving...' : 'Save year'}
              </button>
            </div>
          </form>
        </div>
      )}

      <section className="timeline">
        {years.length === 0 && (
          <div className="empty-timeline">
            <h2>Your timeline is waiting.</h2>
            <p>Add your first year to start your archive.</p>
            <button className="add-year" onClick={openAddForm}>+ Add your first year</button>
          </div>
        )}

        {years.map((item, index) => (
          <div className="timeline-item" key={item.id}>
            <div className="timeline-marker">
              <div className="timeline-dot" style={{ backgroundColor: item.colour }} />
              {index !== years.length - 1 && <div className="timeline-line" />}
            </div>
            <div className="year-card" style={{ backgroundColor: item.colour }}>
              <span>YEAR {index + 1}</span>
              <h2>{item.year}</h2>
              <p>A year in memories, music & stories.</p>
              <div className="year-actions">
                <button className="explore-button" onClick={() => setSelectedYear(item)}>
                  Explore year ↗
                </button>
                <button className="card-edit" onClick={() => openEditForm(item)} aria-label={`Edit ${item.year}`}>✎</button>
                <button className="card-delete" onClick={() => handleDelete(item.id)} aria-label={`Delete ${item.year}`}>×</button>
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
