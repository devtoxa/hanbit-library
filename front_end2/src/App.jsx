import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

// Spring API 호출: body가 있으면 POST, 없으면 GET
async function api(path, token, body) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch('/api' + path, { method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body) })
  const text = await response.text()
  const data = text ? JSON.parse(text) : {}
  if (!response.ok) throw new Error(data.detail ?? `오류가 발생했습니다. (${response.status})`)
  return data
}

function App() {
  const [token, setToken] = useState(null)
  const [books, setBooks] = useState([])
  const [loans, setLoans] = useState([])
  const [message, setMessage] = useState('')

  // 작업을 실행하고 목록을 새로 고친다. 실패하면 이유를 보여준다.
  async function run(work) {
    setMessage('')
    try {
      await work?.()
      setBooks(await api('/books'))
      if (token) setLoans(await api('/loans/me', token))
    } catch (error) {
      setMessage(error.message)
    }
  }
  useEffect(() => { run() }, [token])

  function login(event) {
    event.preventDefault()
    const account = Object.fromEntries(new FormData(event.target))
    const signup = event.nativeEvent.submitter.value === 'signup'
    run(async () => {
      if (signup) await api('/auth/signup', null, account)
      setToken((await api('/auth/login', null, account)).token)
    })
  }

  return (
    <>
      <h1>한빛 도서관</h1>
      {token ? <button onClick={() => { setToken(null); setLoans([]) }}>로그아웃</button> : (
        <form onSubmit={login}>
          <input name="username" placeholder="아이디" />
          <input name="password" type="password" placeholder="비밀번호" />
          <input name="name" placeholder="이름 (가입할 때만)" />
          <button>로그인</button> <button value="signup">회원가입</button>
        </form>
      )}
      <p role="alert">{message}</p>

      <h2>내 대여</h2>
      {loans.map((loan) => (
        <p key={loan.id}>
          {loan.title} ({loan.dueDate}까지){' '}
          <button onClick={() => run(() => api(`/loans/${loan.id}/return`, token, {}))}>반납</button>
        </p>
      ))}

      <h2>도서 목록</h2>
      {books.map((book) => (
        <p key={book.id}>
          {book.title} / {book.author} ({book.availableCopies}권 가능){' '}
          <button disabled={!token} onClick={() => run(() => api('/loans', token, { bookId: book.id }))}>대여</button>
        </p>
      ))}

      <Chat token={token} />
    </>
  )
}

function Chat({ token }) {
  const [answer, setAnswer] = useState('')

  async function ask(event) {
    event.preventDefault()
    const { question, model } = Object.fromEntries(new FormData(event.target))
    setAnswer('답변을 준비하고 있습니다…')
    try {
      setAnswer((await api('/chat', token, { question, model, history: [] })).answer)
    } catch (error) {
      setAnswer(error.message)
    }
  }

  return (
    <form onSubmit={ask}>
      <h2>안내 도우미</h2>
      <select name="model"><option value="ollama">Ollama</option><option value="claude">Claude</option></select>
      <input name="question" placeholder="질문" required /> <button>보내기</button>
      <p style={{ whiteSpace: 'pre-wrap' }}>{answer}</p>
    </form>
  )
}

createRoot(document.getElementById('root')).render(<App />)
