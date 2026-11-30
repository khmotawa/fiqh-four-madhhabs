import type {MetadataRoute} from 'next';

export default function manifest():MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'موسوعة فقه المذاهب الأربعة',
    short_name: 'فقه المذاهب',
    description: 'منصة موسوعة فقه المذاهب الأربعة الخاصة للبحث والتحرير والمراجعة',
    start_url: '/login',
    scope: '/',
    display: 'standalone',
    background_color: '#101c36',
    theme_color: '#101c36',
    dir: 'rtl',
    lang: 'ar',
    icons: [
      {src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any'},
      {src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable'},
    ],
  };
}
