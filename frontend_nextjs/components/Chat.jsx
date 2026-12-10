'use client'

import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api.js'

const EXAMPLES = ['대여 기간은 며칠이에요?', '휴관일이 언제예요?', '회원가입은 어떻게 하나요?']

export default function Chat({ token, onExpired }) {
  const [turns, setTurns] = useState([]) // { question, answer, sources, error }
  const [model, setModel] = useState('ollama')
  const [input, setInput] = useState('')
  const log = useRef(null)
  const waiting = turns.length > 0 && !turns.at(-1).answer && !turns.at(-1).error

  useEffect(() => { setModel(localStorage.getItem('model') ?? 'ollama') }, [])
  useEffect(() => { log.current.scrollTop = log.current.scrollHeight }, [turns])

  async function ask(question) {
    const history = turns.filter((t) => t.answer).slice(-5).flatMap((t) => [
      { role: 'user', content: t.question },
      { role: 'assistant', content: t.answer },
    ])
    setInput('')
    setTurns([...turns, { question }])
    let result
    try {
      result = await api('/chat', { token, body: { question, model, history } })
    } catch (error) {
      if (error.status === 401) return onExpired(error)
      result = { error: error.message }
    }
    setTurns((all) => [...all.slice(0, -1), { question, ...result }])
  }

  return (
    <aside className="chat" aria-label="안내 도우미">
      <div className="chat-head">
        <h2>안내 도우미</h2>
        <select aria-label="AI 모델" value={model} disabled={waiting}
                onChange={(e) => { setModel(e.target.value); localStorage.setItem('model', e.target.value) }}>
          <option value="ollama">Ollama</option>
          <option value="claude">Claude</option>
        </select>
      </div>
      <div className="log" ref={log} aria-live="polite">
        {turns.length === 0 && (
          <div className="examples">
            <p className="muted">도서관 이용에 대해 물어보세요.</p>
            {EXAMPLES.map((q) => <button key={q} onClick={() => ask(q)}>{q}</button>)}
          </div>
        )}
        {turns.map((turn, i) => (
          <div className="turn" key={i}>
            <p className="question">{turn.question}</p>
            {turn.answer && <p className="answer">{turn.answer}</p>}
            {turn.sources?.length > 0 && <p className="sources">찾아본 안내문: {turn.sources.join(', ')}</p>}
            {turn.error && <p className="late">{turn.error}</p>}
            {!turn.answer && !turn.error && <p className="muted">답변을 준비하고 있습니다…</p>}
          </div>
        ))}
      </div>
      <form className="search" onSubmit={(e) => { e.preventDefault(); if (input.trim() && !waiting) ask(input.trim()) }}>
        <input aria-label="질문" placeholder="질문을 입력하세요" maxLength={500}
               value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="primary" disabled={waiting || !input.trim()}>보내기</button>
      </form>
    </aside>
  )
}
