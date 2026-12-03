
import { useState } from 'react'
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

  return (
    <SocketProvider user={user}>
      {user ? <Home /> : <Auth onLogin={setUser} />}
    </SocketProvider>
  )
}

export default App
