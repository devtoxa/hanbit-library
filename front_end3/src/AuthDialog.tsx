// [7단계] 로그인 / 회원가입 창
//
// 창 하나로 두 가지 일을 한다. signup 값이 true면 회원가입, false면 로그인 화면이 된다.

import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { api, messageOf } from './api'
import type { User } from './types'

/** 부모(App)가 넘겨주는 값. 둘 다 '이런 일이 생기면 불러 달라'는 함수다. */
interface Props {
  onClose: () => void // 창을 닫을 때. 받는 값도 돌려주는 값도 없다.
  onLogin: (user: User) => void // 로그인에 성공했을 때. 이용자 정보를 전달한다.
}

export default function AuthDialog({ onClose, onLogin }: Props) {
  // useRef: 실제 HTML 요소를 직접 다뤄야 할 때 쓴다. 화면에 그려지기 전에는 null이다.
  const dialog = useRef<HTMLDialogElement>(null)
  const [signup, setSignup] = useState(false) // 회원가입 화면인가?
  const [error, setError] = useState('') // 실패 이유
  const [busy, setBusy] = useState(false) // 서버 응답을 기다리는 중인가?

  // 컴포넌트가 화면에 나타나면 한 번 실행되어 창을 연다. (끝의 []가 '처음 한 번만'이라는 뜻)
  // showModal()로 열면 뒤쪽 화면이 막히고 Esc 키로 닫을 수 있다.
  // ?.는 dialog.current가 null이면 아무 일도 하지 않고 넘어간다.
  useEffect(() => { dialog.current?.showModal() }, [])

  /** 로그인 또는 가입하기 버튼을 눌렀을 때 */
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault() // 폼을 제출하면 페이지를 새로 고치는 브라우저의 기본 동작을 막는다.

    // 입력칸의 name 속성을 기준으로 값을 한꺼번에 읽는다. 로그인 화면에는 이름 칸이 없어 name이 비어 있다.
    const { username, password, name } = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      // 회원가입이면 먼저 가입하고, 이어서 같은 아이디로 바로 로그인한다.
      if (signup) await api('/auth/signup', { body: { username, password, name } })
      onLogin(await api<User>('/auth/login', { body: { username, password } }))
      // 성공하면 App이 이 창을 없애므로 busy를 되돌릴 필요가 없다.
    } catch (e) {
      setError(messageOf(e))
      setBusy(false) // 고쳐서 다시 시도할 수 있게 버튼을 풀어 준다.
    }
  }

  return (
    // onClose: Esc 키로 창이 닫혔을 때도 App에 알린다.
    <dialog ref={dialog} onClose={onClose} aria-labelledby="auth-title">
      <form onSubmit={submit}>
        <h2 id="auth-title">{signup ? '회원가입' : '로그인'}</h2>

        {/* {조건 && <태그>}는 조건이 참일 때만 태그를 보여 준다. */}
        <label>아이디<input name="username" autoComplete="username" required autoFocus />
          {signup && <small>영문 소문자와 숫자 4~20자</small>}
        </label>
        {/* autoComplete: 브라우저의 비밀번호 저장 기능에 새 비밀번호인지 기존 비밀번호인지 알려 준다. */}
        <label>비밀번호
          <input name="password" type="password" required
                 autoComplete={signup ? 'new-password' : 'current-password'} />
          {signup && <small>영문, 숫자, 기호 8~64자</small>}
        </label>
        {signup && <label>이름<input name="name" autoComplete="name" required /></label>}

        {/* role="alert": 오류가 나타나면 화면 읽기 프로그램이 바로 읽어 준다. */}
        <p className="late" role="alert">{error}</p>
        <button className="primary" disabled={busy}>{signup ? '가입하기' : '로그인'}</button>

        {/* 폼 안의 버튼은 기본이 '제출'이라서, 제출하지 않을 버튼에는 type="button"을 적는다. */}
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
