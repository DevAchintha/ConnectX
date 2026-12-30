
import { useState } from 'react'

function Auth({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false)
  const [isOtpStep, setIsOtpStep] = useState(false)

  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')

  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [resendLoading, setResendLoading] = useState(false)

  const handleResendOtp = async () => {
  setMessage('')
  setResendLoading(true)

  try {
    const response = await fetch(
      'http://localhost:5000/api/auth/resend-otp',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email })
      }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Failed to resend OTP')
    }

    setOtp('')
    setMessage('A new verification code has been sent to your email.')
  } catch (error) {
    setMessage(error.message)
  } finally {
    setResendLoading(false)
  }
}

  const handleSubmit = async (e) => {
    e.preventDefault()
    setMessage('')
    setLoading(true)

    try {
      let endpoint
      let body

      if (isOtpStep) {
        endpoint = 'http://localhost:5000/api/auth/verify-email'
        body = { email, otp }
      } else if (isRegister) {
        endpoint = 'http://localhost:5000/api/auth/register'
        body = { username, email, password }
      } else {
        endpoint = 'http://localhost:5000/api/auth/login'
        body = { email, password }
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Something went wrong')
      }

      if (isOtpStep) {
        setMessage('Email verified! Account created successfully.')
        setIsOtpStep(false)
        setIsRegister(false)
        setOtp('')
        setPassword('')
      } else if (isRegister) {
        setIsOtpStep(true)
        setMessage('Verification code sent to your email.')
      } else {
        localStorage.setItem('token', data.token)
        localStorage.setItem('user', JSON.stringify(data.user))

        onLogin(data.user)
      }

    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <h1>ConnectX</h1>

      <h2>
        {isOtpStep
          ? 'Verify Your Email'
          : isRegister
            ? 'Create Account'
            : 'Welcome Back'}
      </h2>

      <form onSubmit={handleSubmit}>
        {isOtpStep ? (
          <>
            <p>Enter the 6-digit verification code sent to {email}</p>

            <input
              type="text"
              placeholder="Enter 6-digit OTP"
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
              }
              maxLength={6}
              inputMode="numeric"
              required
            />
          </>
        ) : (
          <>
            {isRegister && (
              <input
                type="text"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            )}

            <input
              type="email"
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </>
        )}

        <button type="submit" disabled={loading}>
          {loading
            ? 'Please wait...'
            : isOtpStep
              ? 'Verify Email'
              : isRegister
                ? 'Send Verification Code'
                : 'Login'}
        </button>
                {isOtpStep && (
          <button
            type="button"
            onClick={handleResendOtp}
            disabled={resendLoading || loading}
          >
            {resendLoading ? 'Sending...' : 'Resend Verification Code'}
          </button>
        )}
      </form>

      {message && <p>{message}</p>}

      {!isOtpStep && (
        <p>
          {isRegister
            ? 'Already have an account?'
            : "Don't have an account?"}
          {' '}

          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister)
              setMessage('')
              setPassword('')
              setOtp('')
            }}
          >
            {isRegister ? 'Login' : 'Register'}
          </button>
        </p>
      )}

      {isOtpStep && (
        <p>
          Wrong email?{' '}
          <button
            type="button"
            onClick={() => {
              setIsOtpStep(false)
              setMessage('')
              setOtp('')
            }}
          >
            Go Back
          </button>
        </p>
      )}
    </div>
  )
}

export default Auth
