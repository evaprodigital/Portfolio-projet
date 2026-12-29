import '@fontsource-variable/gabarito'
import '@fontsource/newsreader/500-italic.css'
import './styles/app.css'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { boot } from './state/store'
createRoot(document.getElementById('root')!).render(<App />)
boot()
