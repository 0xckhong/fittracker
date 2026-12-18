import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find root element to mount to');
}

try {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
} catch (err) {
  rootElement.innerHTML = `
    <div style="padding:2rem;font-family:system-ui;max-width:32rem;margin:2rem auto">
      <h1 style="font-size:1.25rem;margin:0 0 0.5rem">FitTracker failed to start</h1>
      <p style="color:#64748b;font-size:0.875rem">${String((err as Error)?.message || err)}</p>
      <p style="color:#94a3b8;font-size:0.75rem;margin-top:1rem">Try a hard refresh, or clear site data for this domain.</p>
    </div>
  `;
  console.error(err);
}
