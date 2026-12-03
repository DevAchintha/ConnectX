
import { SocketProvider } from './contex/SocketContext'
import Auth from './pages/Auth'
import './App.css'

function App() {
  return (
    <SocketProvider user={null}>
      <Auth />
    </SocketProvider>
  )
}

export default App

