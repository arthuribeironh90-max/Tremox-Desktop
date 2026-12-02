// ============================================
// TREMOX DESKTOP - APP PRINCIPAL
// ============================================

import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { initializeStores } from './stores';
import { ChatPage } from './components/chat/ChatComponents';
import { StudioPage } from './components/studio/StudioComponents';
import { SettingsPage, ProvidersPage } from './components/settings/SettingsComponents';
import { ToastContainer } from './components/ui/Modal';
import { useUIStore } from './stores';

function AppContent() {
  const { toasts, removeToast } = useUIStore();
  
  useEffect(() => {
    initializeStores();
  }, []);
  
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ChatPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/studio" element={<StudioPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/providers" element={<ProvidersPage />} />
      </Routes>
      
      <ToastContainer toasts={toasts} onClose={removeToast} position="top-right" />
    </BrowserRouter>
  );
}

function App() {
  return (
    <AppContent />
  );
}

export default App;