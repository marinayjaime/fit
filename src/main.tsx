import '@fontsource-variable/atkinson-hyperlegible-next/index.css'
import '@fontsource-variable/sofia-sans-condensed/index.css'
import './estilos/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App.tsx'

registerSW({ immediate: true })
createRoot(document.getElementById('raiz')!).render(<StrictMode><App /></StrictMode>)
