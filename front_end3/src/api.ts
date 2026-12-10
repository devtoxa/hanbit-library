// [4단계] 서버와 통신하는 함수
//
// 주소 앞의 /api, 로그인 토큰, JSON 변환, 오류 처리를 이 파일에 모았다.
// 덕분에 화면 코드에서는 api<Book[]>('/books')처럼 한 줄로 서버를 부를 수 있다.

/**
 * 서버 요청이 실패했을 때 던지는 오류.
 * 기본 Error에는 문장(message)만 있어서, HTTP 상태 번호(status)를 더했다.
 * 상태 번호가 있어야 '로그인 만료(401)'를 다른 오류와 구분할 수 있다.
 */
export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message) // 부모인 Error가 message를 저장한다.
    this.status = status
  }
}

/** api()를 부를 때 줄 수 있는 선택 사항. 이름 뒤의 ?는 '없어도 된다'는 뜻이다. */
export interface ApiOptions {
  token?: string // 로그인이 필요한 요청일 때
  body?: object // 서버에 보낼 데이터가 있을 때
  method?: 'GET' | 'POST' // 두 문자열 중 하나만 쓸 수 있다.
}

/**
 * Spring API를 호출한다. 실패하면 화면에 보여줄 문장을 담은 ApiError를 던진다.
 *
 * <T>는 '응답의 타입'을 부르는 쪽에서 정하는 자리다(제네릭).
 *   const books = await api<Book[]>('/books')   // books는 Book[] 타입이 된다.
 * 단, 서버가 정말 그 모양으로 보냈는지 실행 중에 검사하지는 않는다.
 *
 * 두 번째 매개변수는 객체를 받자마자 token, body, method로 나눠 담는다.
 *   - method를 안 주면 body가 있을 때 POST, 없을 때 GET이 된다.
 *   - 맨 뒤의 = {} 덕분에 api('/books')처럼 두 번째 값을 생략할 수 있다.
 */
export async function api<T>(path: string, { token, body, method = body ? 'POST' : 'GET' }: ApiOptions = {}): Promise<T> {
  // 1) 요청 헤더 준비. Record<string, string>은 '이름과 값이 모두 문자열인 객체'라는 뜻이다.
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body) headers['Content-Type'] = 'application/json'

  // 2) 요청 보내기. 서버에 아예 닿지 못하면 fetch가 오류를 던져 catch로 간다.
  let response: Response
  try {
    response = await fetch(`/api${path}`, { method, headers, body: body && JSON.stringify(body) })
  } catch {
    throw new ApiError(0, '서버에 연결할 수 없습니다.') // 응답이 없으므로 상태 번호는 0으로 둔다.
  }

  // 3) 성공(상태 번호 200~299)이면 JSON을 객체로 바꿔 돌려준다.
  const text = await response.text()
  if (response.ok) return JSON.parse(text || 'null') // 반납처럼 본문이 없는 응답은 null

  // 4) 400, 401, 500 같은 실패 응답은 fetch가 오류로 여기지 않으므로 직접 오류를 던진다.
  //    Spring은 실패 이유를 { "detail": "..." } 형태로 보내 준다.
  let detail: string | undefined
  try {
    detail = JSON.parse(text).detail
  } catch {
    // 본문이 JSON이 아니면 아래 기본 문장을 쓴다.
  }
  // ??는 왼쪽 값이 없을 때(null 또는 undefined)만 오른쪽 값을 쓴다.
  throw new ApiError(response.status, detail ?? '요청을 처리하지 못했습니다. 서버가 켜져 있는지 확인하세요.')
}

// catch로 잡은 값은 무엇이든 될 수 있어 타입이 unknown이다.
// instanceof로 종류를 확인한 다음에야 message나 status를 꺼낼 수 있다.

/** 오류에서 화면에 보여줄 문장을 꺼낸다. */
export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** 로그인이 만료되어 생긴 오류인지 확인한다. (401 = 로그인 필요) */
export const isExpired = (error: unknown) => error instanceof ApiError && error.status === 401
