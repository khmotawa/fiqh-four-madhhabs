import type {Metadata} from 'next';
import './styles.css';
export const metadata:Metadata={title:'موسوعة فقه المذاهب الأربعة',description:'منصة خاصة لتحرير أحكام المذاهب الأربعة ومراجعتها',robots:{index:false,follow:false}};
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
