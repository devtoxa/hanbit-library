'use client'

import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api.js'

export default function AuthDialog({ onClose, onLogin }) {
  const dialog = useRef(null)
  const [signup, setSignup] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { dialog.current.showModal() }, [])

  async function submit(event) {
    event.preventDefault()
    const { username, password, name } = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      if (signup) await api('/auth/signup', { body: { username, password, name } })
      onLogin(await api('/auth/login', { body: { username, password } }))
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="auth-title">
      <form onSubmit={submit}>
        <h2 id="auth-title">{signup ? '회원가입' : '로그인'}</h2>
        <label>아이디<input name="username" autoComplete="username" required autoFocus />
          {signup && <small>영문 소문자와 숫자 4~20자</small>}
        </label>
        <label>비밀번호
          <input name="password" type="password" required
                 autoComplete={signup ? 'new-password' : 'current-password'} />
          {signup && <small>영문, 숫자, 기호 8~64자</small>}
        </label>
        {signup && <label>이름<input name="name" autoComplete="name" required /></label>}
        <p className="late" role="alert">{error}</p>
        <button className="primary" disabled={busy}>{signup ? '가입하기' : '로그인'}</button>
        <div className="dialog-foot">
          <button type="button" className="link" onClick={() => { setSignup(!signup); setError('') }}>
            {signup ? '이미 회원이에요' : '회원가입'}
          </button>
          <button type="button" className="link" onClick={onClose}>닫기</button>
        </div>
      </form>
    </dialog>
  )
}
