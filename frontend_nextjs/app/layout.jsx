import './globals.css'

export const metadata = { title: '한빛 도서관' }

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}
