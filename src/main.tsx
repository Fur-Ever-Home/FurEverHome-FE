import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import AuthSessionProvider from './AuthSessionProvider';
import { FavoritesProvider } from './features/favorites';
import { RequestsProvider } from './features/requests';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthSessionProvider>
        <FavoritesProvider>
          <RequestsProvider>
            <App />
          </RequestsProvider>
        </FavoritesProvider>
      </AuthSessionProvider>
    </BrowserRouter>
  </React.StrictMode>
);
