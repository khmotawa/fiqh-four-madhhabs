import type {Metadata, Viewport} from 'next';
import {PwaRegister} from '@/components/PwaRegister';
import './styles.css';

export const metadata:Metadata={
  title:'موسوعة فقه المذاهب الأربعة',
  description:'منصة خاصة لتحرير أحكام المذاهب الأربعة ومراجعتها',
  robots:{index:false,follow:false},
  applicationName:'موسوعة فقه المذاهب الأربعة',
  manifest:'/manifest.webmanifest',
  icons:{
    icon:[{url:'/icon-192.png',sizes:'192x192',type:'image/png'},{url:'/icon-512.png',sizes:'512x512',type:'image/png'}],
    apple:[{url:'/apple-icon.png',sizes:'180x180',type:'image/png'}]
  },
  appleWebApp:{capable:true,title:'فقه المذاهب',statusBarStyle:'default'}
};
export const viewport:Viewport={themeColor:'#101c36',width:'device-width',initialScale:1};
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="ar" dir="rtl"><body><PwaRegister/>{children}</body></html>;
}
