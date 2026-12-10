export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/** Spring API를 호출한다. 실패하면 화면에 보여줄 문장을 담은 ApiError를 던진다. */
export async function api(path, { token, body, method = body ? 'POST' : 'GET' } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(`/api${path}`, { method, headers, body: body && JSON.stringify(body) })
  } catch {
    throw new ApiError(0, '서버에 연결할 수 없습니다.')
  }
  const text = await response.text()
  if (response.ok) return text ? JSON.parse(text) : null

  let detail
  try {
    detail = JSON.parse(text).detail
  } catch {
    // 본문이 JSON이 아니면 아래 기본 문장을 쓴다.
  }
  throw new ApiError(response.status, detail ?? '요청을 처리하지 못했습니다. 서버가 켜져 있는지 확인하세요.')
}
