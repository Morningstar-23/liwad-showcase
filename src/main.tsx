import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ShowcaseProvider } from './context/ShowcaseContext';
import App from './App';
import './styles/global.css';

const basename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <ShowcaseProvider>
        <App />
      </ShowcaseProvider>
    </BrowserRouter>
  </StrictMode>,
);