import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App';
import { AuthProvider } from './AuthContext';
import { ThemeProvider } from './ThemeContext';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider><BrowserRouter><AuthProvider><App /><Toaster position="top-right" toastOptions={{ style: { border: '1px solid #e5e7eb', boxShadow: 'none', fontSize: '13px' } }} /></AuthProvider></BrowserRouter></ThemeProvider>
  </React.StrictMode>
);
