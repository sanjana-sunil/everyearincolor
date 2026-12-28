
import { useState } from 'react'
import { supabase } from '../lib/supabase'
import './login.css'

export default function Login() {
  const [isSignup, setIsSignup] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password
        })

        if (error) throw error

        setMessage(
          data.session
            ? 'Account created successfully!'
            : 'Check your email to confirm your account.'
        )
      } else {
        const { error } =
          await supabase.auth.signInWithPassword({
            email,
            password
          })

        if (error) throw error

        setMessage('Login successful!')
      }
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async () => {
    if (!email) {
      setMessage('Enter your email address first.')
      return
    }

    const { error } =
      await supabase.auth.resetPasswordForEmail(email)

    setMessage(
      error ? error.message : 'Password reset email sent!'
    )
  }

  return (
    <div className="login-page">

      <nav className="navbar">
        <h2>everyearincolor<span>.</span></h2>
        <span className="nav-label">YOUR PERSONAL ARCHIVE</span>
      </nav>

      <main className="login-container">

        <section className="intro">
          <p className="eyebrow">A LITTLE BIT OF EVERY YEAR</p>

          <h1>
            Every year,<br />
            <span>a different colour.</span>
          </h1>

          <p className="intro-text">
            A little archive of everything you loved,
            listened to, read and watched.
          </p>

          <div className="colour-strip">
            {['#D8A5A5', '#B4C5A5', '#D8C18C',
              '#A6B7D2', '#B9A4CB'].map(color => (
              <div
                key={color}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </section>

        <section className="login-card">

          <h2>
            {isSignup ? 'Create your archive.' : 'Welcome back.'}
          </h2>

          <p className="card-description">
            {isSignup
              ? 'Start collecting your favourite things.'
              : 'Your memories are right where you left them.'}
          </p>

          <form onSubmit={handleSubmit}>

            <label>Email address</label>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />

            <label>Password</label>
            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              minLength={6}
              required
            />

            {!isSignup && (
              <button
                type="button"
                className="forgot-password"
                onClick={handleForgotPassword}
              >
                Forgot password?
              </button>
            )}

            <button
              type="submit"
              className="login-button"
              disabled={loading}
            >
              {loading
                ? 'Please wait...'
                : isSignup ? 'Create account' : 'Log in'}
            </button>

          </form>

          {message && (
            <p className="message">{message}</p>
          )}

          <p className="signup-text">
            {isSignup ? 'Already have an account?' : 'New here?'}
            <button
              onClick={() => {
                setIsSignup(!isSignup)
                setMessage('')
              }}
            >
              {isSignup ? 'Log in' : 'Create an account'}
            </button>
          </p>

        </section>

      </main>

      <footer>
        A collection of years, memories and little things.
      </footer>

    </div>
  )
}
