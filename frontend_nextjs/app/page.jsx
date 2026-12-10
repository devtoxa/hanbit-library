import Library from '../components/Library.jsx'
import { SPRING_URL } from '../lib/spring.mjs'

export const dynamic = 'force-dynamic' // 재고가 바뀌므로 요청할 때마다 새로 그린다.

/** 서버에서 실행된다. Spring이 꺼져 있으면 null을 넘기고, 화면에서 다시 시도하며 오류를 알린다. */
async function getBooks() {
  try {
    const response = await fetch(`${SPRING_URL}/api/books`)
    return response.ok ? await response.json() : null
  } catch {
    return null
  }
}

export default async function Page() {
  return <Library initialBooks={await getBooks()} />
}
