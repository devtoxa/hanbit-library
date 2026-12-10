// [5단계] 프로그램의 시작점
//
// index.html이 이 파일을 불러오면, 비어 있던 <div id="root"> 안에 App 화면을 그린다.

import { createRoot } from 'react-dom/client'
import App from './App'
import './style.css' // CSS도 import하면 Vite가 화면에 적용해 준다.

// getElementById는 요소를 못 찾으면 null을 돌려주므로 타입이 'HTMLElement | null'이다.
// 끝의 느낌표(!)는 "index.html에 root가 반드시 있으니 null이 아니다"라고 TypeScript에 알려 준다.
createRoot(document.getElementById('root')!).render(<App />)
