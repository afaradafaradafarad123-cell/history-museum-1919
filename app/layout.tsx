import './globals.css'
import type { Metadata } from 'next'
export const metadata: Metadata = { title: 'متحف 1919 التفاعلي | Abd Al-Rahman Hisham', description: 'أثر ثورة 1919م في الوحدة الوطنية والمواطنة والهوية المصرية' }
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>
}
