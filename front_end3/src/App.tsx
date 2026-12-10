// [6단계] 도서 목록과 검색  [7단계] 로그인 상태  [8단계] 대여와 반납
//
// 화면 전체를 맡는 컴포넌트다. 코드는 다음 순서로 되어 있다.
//   1. 상태(state)   : 화면에 보여줄 데이터
//   2. 함수와 effect : 서버에서 데이터를 가져오고 바꾸는 일
//   3. return        : 상태를 화면으로 그리는 부분

import { useCallback, useEffect, useState } from 'react'
import { api, isExpired, messageOf, type ApiOptions } from './api'
import AuthDialog from './AuthDialog'
import Chat from './Chat'
import type { Book, Loan, User } from './types' // import type: 타입만 가져온다.

/**
 * 저장해 둔 로그인 정보를 읽는다. 없으면 null이다.
 * sessionStorage는 새로 고침해도 남고, 브라우저 탭을 닫으면 지워진다.
 */
const savedUser = (): User | null => JSON.parse(sessionStorage.getItem('user') ?? 'null')

export default function App() {
  // ── 1. 상태 ─────────────────────────────────────────────
  // const [값, 값을 바꾸는 함수] = useState(처음 값)
  // 바꾸는 함수를 부르면 React가 화면을 다시 그린다.
  const [user, setUser] = useState(savedUser) // 로그인한 이용자. null이면 로그아웃 상태
  const [authOpen, setAuthOpen] = useState(false) // 로그인 창이 열려 있는가?
  const [keyword, setKeyword] = useState('') // 검색어
  const [books, setBooks] = useState<Book[] | null>(null) // null은 '아직 못 받음', []는 '검색 결과 없음'
  const [loans, setLoans] = useState<Loan[]>([]) // 내가 빌린 책
  const [notice, setNotice] = useState('') // 위쪽에 보여줄 안내 문장
  const [busy, setBusy] = useState(false) // 대여나 반납을 처리하는 중인가?

  // ── 2. 함수와 effect ────────────────────────────────────
  // useCallback은 화면을 다시 그려도 같은 함수를 계속 쓰게 한다.
  // 아래 useEffect가 이 함수들을 지켜보는데, 매번 새 함수가 되면 서버를 끝없이 다시 부르게 된다.
  // 끝의 [ ]에는 함수 안에서 쓰는, 바뀔 수 있는 값을 적는다.

  /** 로그인(next에 이용자) 또는 로그아웃(next에 null) */
  const changeUser = useCallback((next: User | null) => {
    if (next) sessionStorage.setItem('user', JSON.stringify(next))
    else sessionStorage.removeItem('user')
    setUser(next)
    setLoans([]) // 이전 이용자의 대여 목록이 남지 않게 비운다.
    setNotice('')
  }, [])

  /** 오류를 화면에 알린다. 로그인이 만료된 오류라면 로그아웃도 한다. */
  const showError = useCallback((error: unknown) => {
    if (isExpired(error)) {
      changeUser(null)
      setNotice('로그인이 만료되었습니다. 다시 로그인해 주세요.')
    } else {
      setNotice(messageOf(error))
    }
  }, [changeUser])

  /** 도서 목록을 가져온다. word가 빈 문자열이면 전체 목록이다. */
  const loadBooks = useCallback(async (word: string) => {
    try {
      // encodeURIComponent: 한글, 공백, & 같은 글자를 주소에 넣을 수 있게 바꾼다.
      setBooks(await api<Book[]>(`/books?keyword=${encodeURIComponent(word)}`))
    } catch (error) {
      showError(error)
    }
  }, [showError])

  // 화면이 처음 나타날 때 전체 도서를 가져온다.
  useEffect(() => { loadBooks('') }, [loadBooks])

  // 로그인한 이용자가 바뀔 때마다 그 사람의 대여 목록을 가져온다.
  useEffect(() => {
    if (!user) return
    let current = true
    // then(성공했을 때, 실패했을 때)
    api<Loan[]>('/loans/me', { token: user.token })
      .then((data) => current && setLoans(data), (error) => current && showError(error))
    // 돌려준 함수는 이용자가 바뀔 때 실행된다.
    // 응답이 오기 전에 로그아웃했다면, 뒤늦게 도착한 이전 이용자의 응답을 무시한다.
    return () => { current = false }
  }, [user, showError])

  /**
   * 대여와 반납이 함께 쓰는 함수. 둘 다 '요청 → 목록 새로 고침 → 완료 안내' 순서가 같다.
   * @param path    호출할 주소
   * @param options 함께 보낼 데이터
   * @param done    성공했을 때 보여줄 문장
   */
  async function change(path: string, options: ApiOptions, done: string) {
    if (!user) return setAuthOpen(true) // 로그인하지 않았으면 로그인 창을 연다.
    setBusy(true) // 버튼을 막아 두 번 눌리지 않게 한다.
    try {
      await api(path, { token: user.token, method: 'POST', ...options })
      setLoans(await api<Loan[]>('/loans/me', { token: user.token }))
      setNotice(done)
      await loadBooks(keyword) // 남은 권수가 바뀌었으므로 도서 목록도 다시 가져온다.
    } catch (error) {
      showError(error)
    } finally {
      setBusy(false) // 성공하든 실패하든 버튼을 다시 풀어 준다.
    }
  }

  const rent = (book: Book) =>
    change('/loans', { body: { bookId: book.id } }, `'${book.title}' 대여를 마쳤습니다.`)
  const giveBack = (loan: Loan) => change(`/loans/${loan.id}/return`, {}, `'${loan.title}' 반납을 마쳤습니다.`)

  // ── 3. 화면 ─────────────────────────────────────────────
  // 중괄호 { } 안에는 JavaScript 식을 쓸 수 있다.
  //   {조건 ? A : B}      조건이 참이면 A, 거짓이면 B
  //   {조건 && A}         조건이 참일 때만 A
  //   {배열.map(...)}     배열의 값마다 태그를 하나씩 만든다. key는 각 항목을 구분하는 번호다.
  return (
    <>
      {/* 맨 위: 도서관 이름과 로그인 / 로그아웃 */}
      <header>
        <h1>한빛 도서관</h1>
        {user
          ? <div className="account"><span>{user.name}님</span><button onClick={() => changeUser(null)}>로그아웃</button></div>
          : <button onClick={() => setAuthOpen(true)}>로그인</button>}
      </header>

      <main>
        {/* 왼쪽: 안내 문장, 내 대여, 도서 목록 */}
        <div>
          <p className="notice" role="status">{notice}</p>

          {/* 내 대여: 로그인했을 때만 보인다. */}
          {user && (
            <section>
              <h2>내 대여</h2>
              {loans.length === 0 && <p className="muted">빌린 책이 없습니다.</p>}
              <ul className="rows">
                {loans.map((loan) => (
                  <li key={loan.id}>
                    <div>
                      <strong>{loan.title}</strong>
                      {/* 연체된 책은 빨간색(late)으로 표시한다. */}
                      <span className={loan.overdue ? 'late' : 'muted'}>
                        {loan.dueDate}까지{loan.overdue && ' (연체)'}
                      </span>
                    </div>
                    <button disabled={busy} onClick={() => giveBack(loan)}>반납</button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2>도서 목록</h2>
            {/* 입력할 때마다 keyword에 저장하고, 검색 버튼이나 Enter를 누르면 서버에서 찾는다. */}
            <form className="search" onSubmit={(e) => { e.preventDefault(); loadBooks(keyword) }}>
              <input aria-label="책 제목 또는 저자" placeholder="책 제목 또는 저자"
                     value={keyword} onChange={(e) => setKeyword(e.target.value)} />
              <button>검색</button>
            </form>
            {/* books가 아직 null이면 ?. 덕분에 오류 없이 아무것도 그리지 않는다. */}
            {books?.length === 0 && <p className="muted">찾는 책이 없습니다.</p>}
            <ul className="rows">
              {books?.map((book) => {
                // some: 내 대여 목록에 이 책이 하나라도 있으면 true
                const mine = loans.some((loan) => loan.bookId === book.id)
                return (
                  <li key={book.id}>
                    <div>
                      <strong>{book.title}</strong>
                      <span className="muted">{book.author} · {book.totalCopies}권 중 {book.availableCopies}권 대여 가능</span>
                    </div>
                    {/* 처리 중이거나, 이미 빌렸거나, 남은 책이 없으면 누를 수 없다. */}
                    <button className="primary" disabled={busy || mine || book.availableCopies === 0}
                            onClick={() => rent(book)}>
                      {mine ? '대여 중' : '대여'}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>

        {/* 오른쪽: 안내 도우미
            key가 바뀌면 React는 컴포넌트를 버리고 새로 만든다.
            로그인 상태가 바뀌면 대화를 새로 시작해 이전 이용자의 내용이 남지 않게 한다. */}
        <Chat key={user?.token ?? 'guest'} token={user?.token} onExpired={showError} />
      </main>

      {/* 로그인 창: authOpen이 true일 때만 만들어진다. */}
      {authOpen && (
        <AuthDialog onClose={() => setAuthOpen(false)}
                    onLogin={(next) => { changeUser(next); setAuthOpen(false) }} />
      )}
    </>
  )
}
