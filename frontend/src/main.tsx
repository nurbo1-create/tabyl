// Қосымшаның кіру нүктесі: React-ті index.html ішіндегі #root элементіне қосады.
// StrictMode әзірлеу кезінде қосымша тексерулерді іске қосады, жинақталған нұсқаға әсер етпейді.

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './styles/global.css'

// #root жоқ болса, бос ақ бет емес, түсінікті қате шығады.
const container = document.getElementById('root')
if (!container) throw new Error('Root element #root not found')

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
