import { createRoot } from 'react-dom/client'
import App from './App'
import './ui/echo.css'

const root = document.getElementById('root')
if (!root) throw new Error('ECHO mount point is missing')
createRoot(root).render(<App />)
