
import { useState } from 'react'

function Auth() {
  const [isRegister, setIsRegister] = useState(false)

  return (
    <div className="auth-container">
      <h1>ConnectX</h1>
      <h2>{isRegister ? 'Create Account' : 'Welcome Back'}</h2>

      <form>
        {isRegister && (
          <input
            type="text"
            placeholder="Username"
            required
          />
        )}

        <input
          type="email"
          placeholder="Email Address"
          required
        />

        <input
          type="password"
          placeholder="Password"
          required
        />

        <button type="submit">
          {isRegister ? 'Register' : 'Login'}
        </button>
      </form>

      <p>
        {isRegister
          ? 'Already have an account?'
          : "Don't have an account?"}
        {' '}
        <button
          type="button"
          onClick={() => setIsRegister(!isRegister)}
        >
          {isRegister ? 'Login' : 'Register'}
        </button>
      </p>
    </div>
  )
}

export default Auth
