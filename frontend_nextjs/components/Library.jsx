'use client'

import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import AuthDialog from './AuthDialog.jsx'
import Chat from './Chat.jsx'

export default function Library({ initialBooks }) {
  const [user, setUser] = useState(null) // { token, name } 또는 null
  const [authOpen, setAuthOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [books, setBooks] = useState(initialBooks)
  const [loans, setLoans] = useState([])
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const changeUser = useCallback((next) => {
    if (next) sessionStorage.setItem('user', JSON.stringify(next))
    else sessionStorage.removeItem('user')
    setUser(next)
    setLoans([])
    setNotice('')
  }, [])

  const showError = useCallback((error) => {
    if (error.status === 401) {
      changeUser(null)
      setNotice('로그인이 만료되었습니다. 다시 로그인해 주세요.')
    } else {
      setNotice(error.message)
    }
  }, [changeUser])

  const loadBooks = useCallback(async (word) => {
    try {
      setBooks(await api(`/books?keyword=${encodeURIComponent(word)}`))
    } catch (error) {
      showError(error)
    }
  }, [showError])

  // sessionStorage는 브라우저에만 있으므로 화면이 뜬 뒤에 로그인 정보를 읽는다.
  useEffect(() => { setUser(JSON.parse(sessionStorage.getItem('user'))) }, [])

  useEffect(() => { if (!initialBooks) loadBooks('') }, [initialBooks, loadBooks])

  useEffect(() => {
    if (!user) return
    let current = true
    api('/loans/me', { token: user.token })
      .then((data) => current && setLoans(data), (error) => current && showError(error))
    return () => { current = false }
  }, [user, showError])

  async function change(path, options, done) {
    setBusy(true)
    try {
      await api(path, { token: user.token, method: 'POST', ...options })
      setLoans(await api('/loans/me', { token: user.token }))
      setNotice(done)
      await loadBooks(keyword)
    } catch (error) {
      showError(error)
    } finally {
      setBusy(false)
    }
  }

  const rent = (book) => user
    ? change('/loans', { body: { bookId: book.id } }, `'${book.title}' 대여를 마쳤습니다.`)
    : setAuthOpen(true)
  const giveBack = (loan) => change(`/loans/${loan.id}/return`, {}, `'${loan.title}' 반납을 마쳤습니다.`)

  return (
    <>
      <header>
        <h1>한빛 도서관</h1>
        {user
          ? <div className="account"><span>{user.name}님</span><button onClick={() => changeUser(null)}>로그아웃</button></div>
          : <button onClick={() => setAuthOpen(true)}>로그인</button>}
      </header>

      <main>
        <div>
          <p className="notice" role="status">{notice}</p>

          {user && (
            <section>
              <h2>내 대여</h2>
              {loans.length === 0 && <p className="muted">빌린 책이 없습니다.</p>}
              <ul className="rows">
                {loans.map((loan) => (
                  <li key={loan.id}>
                    <div>
                      <strong>{loan.title}</strong>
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
            <form className="search" onSubmit={(e) => { e.preventDefault(); loadBooks(keyword) }}>
              <input aria-label="책 제목 또는 저자" placeholder="책 제목 또는 저자"
                     value={keyword} onChange={(e) => setKeyword(e.target.value)} />
              <button>검색</button>
            </form>
            {books?.length === 0 && <p className="muted">찾는 책이 없습니다.</p>}
            <ul className="rows">
              {books?.map((book) => {
                const mine = loans.some((loan) => loan.bookId === book.id)
                return (
                  <li key={book.id}>
                    <div>
                      <strong>{book.title}</strong>
                      <span className="muted">{book.author} · {book.totalCopies}권 중 {book.availableCopies}권 대여 가능</span>
                    </div>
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

        {/* 로그인 상태가 바뀌면 대화를 새로 시작해 이전 이용자의 내용이 남지 않게 한다. */}
        <Chat key={user?.token ?? 'guest'} token={user?.token} onExpired={showError} />
      </main>

      {authOpen && (
        <AuthDialog onClose={() => setAuthOpen(false)}
                    onLogin={(next) => { changeUser(next); setAuthOpen(false) }} />
      )}
    </>
  )
}
