import React from 'react'
import ReactDOM from 'react-dom/client'
import { ConvexProvider, ConvexReactClient } from 'convex/react'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import './index.css'

const convexUrl = import.meta.env.VITE_CONVEX_URL
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      {convex ? (
        <ConvexProvider client={convex}>
          <App />
        </ConvexProvider>
      ) : (
        <div className="min-h-screen bg-slate-950 text-slate-100 p-6 font-sans text-sm">
          Configuration manquante : définissez <code>VITE_CONVEX_URL</code> dans <code>.env.local</code>.
        </div>
      )}
    </ErrorBoundary>
  </React.StrictMode>,
)
