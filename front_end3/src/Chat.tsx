// [9단계] 안내 도우미(챗봇)
//
// 질문이 오가는 길: 이 화면 → Spring(8080) → FastAPI(8001) → Ollama 또는 Claude

import { useEffect, useRef, useState } from 'react'
import { api, isExpired, messageOf } from './api'
import type { ChatReply } from './types'

// 대화를 시작하기 전에 보여줄 예시 질문. 바뀌지 않는 값이라 컴포넌트 밖에 둔다.
const EXAMPLES = ['대여 기간은 며칠이에요?', '휴관일이 언제예요?', '회원가입은 어떻게 하나요?']

interface Props {
  token?: string // 로그인하지 않아도 질문할 수 있으므로 없을 수 있다.
  onExpired: (error: unknown) => void // 로그인이 만료되었을 때 App에 알린다.
}

/**
 * 질문 하나와 그 결과. answer와 error가 모두 없으면 답변을 기다리는 중이다.
 *
 * Partial<ChatReply>는 ChatReply의 answer와 sources를 '없어도 되는 값'으로 바꾼 타입이다.
 * 질문을 막 보낸 순간에는 아직 답변이 없기 때문에 필요하다.
 */
interface Turn extends Partial<ChatReply> {
  question: string
  error?: string
}

export default function Chat({ token, onExpired }: Props) {
  // 빈 배열만 보고는 무엇이 들어갈지 알 수 없어 <Turn[]>으로 타입을 알려 준다.
  const [turns, setTurns] = useState<Turn[]>([])
  // 고른 모델은 localStorage에 저장해 브라우저를 껐다 켜도 유지한다. 처음에는 'ollama'를 쓴다.
  const [model, setModel] = useState(() => localStorage.getItem('model') ?? 'ollama')
  const [input, setInput] = useState('') // 입력칸의 내용
  const log = useRef<HTMLDivElement>(null) // 대화가 표시되는 영역

  // 기다리는 중인지는 마지막 질문을 보면 알 수 있으므로 state를 따로 만들지 않고 계산한다.
  const last = turns.at(-1) // at(-1)은 배열의 마지막 값. 배열이 비었으면 undefined다.
  const waiting = last !== undefined && !last.answer && !last.error

  // 대화(turns)가 바뀔 때마다 맨 아래로 스크롤해 새 내용이 보이게 한다.
  useEffect(() => { log.current?.scrollTo(0, log.current.scrollHeight) }, [turns])

  /** 질문을 보내고 답변을 받는다. */
  async function ask(question: string) {
    // 1) 앞의 대화를 함께 보내야 "그럼 연장은요?" 같은 이어지는 질문을 이해한다.
    //    답변을 받은 것만 골라(filter) 최근 5개를 남기고(slice),
    //    질문과 답변을 한 줄로 펼친다(flatMap). 예: [질문1, 답변1, 질문2, 답변2]
    const history = turns.filter((t) => t.answer).slice(-5).flatMap((t) => [
      { role: 'user', content: t.question },
      { role: 'assistant', content: t.answer },
    ])

    // 2) 답변을 기다리지 않고 질문부터 화면에 표시한다.
    //    React는 새 배열을 받아야 바뀐 것을 알기 때문에 push 대신 [...기존, 새 값]으로 만든다.
    setInput('')
    setTurns([...turns, { question }])

    // 3) 답변을 받는다. 실패하면 오류 문장을 결과로 삼는다.
    let result: Partial<Turn>
    try {
      result = await api<ChatReply>('/chat', { token, body: { question, model, history } })
    } catch (error) {
      if (isExpired(error)) return onExpired(error)
      result = { error: messageOf(error) }
    }

    // 4) 마지막 항목(기다리던 질문)을 결과가 담긴 것으로 바꾼다.
    //    기다리는 동안 이 함수 안의 turns는 예전 값 그대로이므로, 최신 값을 all로 받아서 쓴다.
    setTurns((all) => [...all.slice(0, -1), { question, ...result }])
  }

  return (
    <aside className="chat" aria-label="안내 도우미">
      <div className="chat-head">
        <h2>안내 도우미</h2>
        {/* 모델 선택. 답변을 기다리는 동안에는 바꿀 수 없다. */}
        <select aria-label="AI 모델" value={model} disabled={waiting}
                onChange={(e) => { setModel(e.target.value); localStorage.setItem('model', e.target.value) }}>
          <option value="ollama">Ollama</option>
          <option value="claude">Claude</option>
        </select>
      </div>

      {/* aria-live: 새 답변이 나타나면 화면 읽기 프로그램이 읽어 준다. */}
      <div className="log" ref={log} aria-live="polite">
        {/* 아직 대화가 없으면 예시 질문을 보여 준다. 누르면 바로 질문한다. */}
        {turns.length === 0 && (
          <div className="examples">
            <p className="muted">도서관 이용에 대해 물어보세요.</p>
            {EXAMPLES.map((q) => <button key={q} onClick={() => ask(q)}>{q}</button>)}
          </div>
        )}

        {/* 질문마다 답변, 찾아본 안내문, 오류, 대기 문구 중 해당하는 것만 나타난다. */}
        {turns.map((turn, i) => (
          <div className="turn" key={i}>
            <p className="question">{turn.question}</p>
            {turn.answer && <p className="answer">{turn.answer}</p>}
            {turn.sources && turn.sources.length > 0 && <p className="sources">찾아본 안내문: {turn.sources.join(', ')}</p>}
            {turn.error && <p className="late">{turn.error}</p>}
            {!turn.answer && !turn.error && <p className="muted">답변을 준비하고 있습니다…</p>}
          </div>
        ))}
      </div>

      {/* trim()은 앞뒤 공백을 없앤다. 빈 질문이거나 답변을 기다리는 중이면 보내지 않는다. */}
      <form className="search" onSubmit={(e) => { e.preventDefault(); if (input.trim() && !waiting) ask(input.trim()) }}>
        <input aria-label="질문" placeholder="질문을 입력하세요" maxLength={500}
               value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="primary" disabled={waiting || !input.trim()}>보내기</button>
      </form>
    </aside>
  )
}
