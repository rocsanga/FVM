import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import './index.css';

// Khôi phục chế độ chữ lớn & tương phản cao nếu người dùng đã bật trước đó
try {
  if (localStorage.getItem('fvm_accessible_large') === '1') {
    document.documentElement.classList.add('fvm-accessible-large');
  }
} catch {
  // bỏ qua trong môi trường hạn chế storage
}

// Đăng ký PWA Service Worker để hỗ trợ hoạt động offline trên điện thoại & buổi thi KHKT
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>
);
