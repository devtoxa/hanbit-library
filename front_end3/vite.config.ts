// [2단계] 개발 서버이자 빌드 도구인 Vite의 설정

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // JSX(<App /> 같은 문법)를 처리하고, 코드를 저장하면 화면을 바로 갱신한다.
  plugins: [react()],

  // port       : http://localhost:5175 로 접속한다.
  // strictPort : 5175를 이미 쓰고 있으면 다른 번호로 바꾸지 않고 오류를 낸다.
  // proxy      : /api로 시작하는 요청은 Spring 서버(8080)로 넘긴다.
  //              브라우저에는 같은 주소로 보여서 CORS 설정이 필요 없다.
  // React는 Spring 서버만 호출한다. 챗봇 질문도 Spring이 받아 FastAPI로 전달한다.
  server: { port: 5175, strictPort: true, proxy: { '/api': 'http://127.0.0.1:8080' } },
})
