import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Dashboard from './components/dashboard.jsx';
import { Toaster } from './components/ui/sonner.jsx';
import { TooltipProvider } from './components/ui/tooltip.jsx';
import './index.css';

function App() {
  return <BrowserRouter><TooltipProvider><Toaster position="bottom-right" closeButton /><Routes><Route path="*" element={<Dashboard />} /></Routes></TooltipProvider></BrowserRouter>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
