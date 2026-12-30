import { useState, useEffect } from 'react'
import { SocketProvider } from './contex/SocketContext'
import Auth from './pages/Auth'
import Home from './pages/Home'
import './App.css'

function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || null
    } catch {
      return null
    }
  })

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
  }

  useEffect(() => {
    window.addEventListener('connectx:unauthorized', handleLogout)

    return () => {
      window.removeEventListener('connectx:unauthorized', handleLogout)
    }
  }, [])

  return (
    <SocketProvider user={user}>
      {user ? (
        <Home onLogout={handleLogout} />
      ) : (
        <Auth onLogin={setUser} />
      )}
    </SocketProvider>
  )
}

export default App