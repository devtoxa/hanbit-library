import { SPRING_URL } from './lib/spring.mjs'

/** @type {import('next').NextConfig} */
export default {
  // 브라우저의 /api 요청을 Spring 서버로 전달한다.
  rewrites: async () => [{ source: '/api/:path*', destination: `${SPRING_URL}/api/:path*` }],
  // 챗봇 답변은 기본 제한인 30초를 넘을 수 있다.
  experimental: { proxyTimeout: 130_000 },
}
