// [3단계] 데이터의 형태(타입) 정의
//
// Spring API가 돌려주는 JSON이 어떤 모양인지 적어 둔 파일이다.
// 여기에 적어 두면 book.titel 같은 오타나 없는 값 사용을 실행 전에 편집기가 알려 준다.
// interface는 검사에만 쓰이고, 브라우저에서 실행되는 JavaScript에는 남지 않는다.

/** 로그인한 이용자. POST /api/auth/login의 응답 */
export interface User {
  token: string // 로그인 증명서(JWT). 이후 요청에 함께 보내 본인임을 알린다.
  name: string // 화면 위쪽에 표시할 이름
}

/** 도서 한 권의 정보. GET /api/books는 이것의 배열(Book[])을 돌려준다. */
export interface Book {
  id: number
  title: string
  author: string
  totalCopies: number // 도서관이 가진 전체 권수
  availableCopies: number // 지금 빌릴 수 있는 권수. 0이면 대여 버튼을 막는다.
}

/** 내가 빌린 책 한 건. GET /api/loans/me는 이것의 배열(Loan[])을 돌려준다. */
export interface Loan {
  id: number // 대여 번호. 반납할 때 쓴다. (책 번호가 아니다)
  bookId: number // 책 번호. 도서 목록에서 '대여 중'인 책을 찾을 때 쓴다.
  title: string
  dueDate: string // 반납 예정일. JSON에는 날짜 타입이 없어 문자열로 온다. 예: "2026-12-18"
  overdue: boolean // 연체되었으면 true
}

/** 안내 도우미의 답변. POST /api/chat의 응답 */
export interface ChatReply {
  answer: string
  sources: string[] // 답변할 때 찾아본 안내문 제목들
}
