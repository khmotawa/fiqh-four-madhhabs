'use client';
import {useEffect} from 'react';

// Registration enables installable app behavior, not offline access.
// This deliberately does not cache authenticated pages, API requests or user data.
export function PwaRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onLoad = () => {void navigator.serviceWorker.register('/sw.js', {scope:'/'}).catch(() => {});};
    if (document.readyState === 'complete') onLoad();
    else window.addEventListener('load', onLoad, {once:true});
    return () => window.removeEventListener('load', onLoad);
  }, []);
  return null;
}
