import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { WarehousePage } from './WarehousePage.tsx';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WarehousePage />
  </StrictMode>,
);
