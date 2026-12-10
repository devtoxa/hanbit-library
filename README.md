# 한빛 도서관

회원가입, 도서 대여, AI 안내 챗봇이 있는 예제 프로젝트입니다.

```
React (5173)  →  Spring Boot (8080)  →  FastAPI (8001)  →  Ollama 또는 Claude
화면              회원, 대여, MySQL        RAG 챗봇
                        ↑                     │
                        └── 도서, 내 대여 조회 ┘
```

| 폴더 | 역할 |
|---|---|
| `backend` | 회원가입, 로그인, 대여, 반납. 챗봇 질문을 FastAPI로 전달 |
| `chatbot` | `docs` 안내문 검색(RAG)과 AI 답변 |
| `frontend` | React로 만든 도서관 화면과 채팅창 |
| `front_end2` | 핵심 기능만 남긴 최소 React 코드 (5174) |
| `front_end3` | `frontend`의 TypeScript 버전 (5175) |
| `frontend_nextjs` | 같은 화면의 Next.js 버전 (3000) |

## 준비

Java 21, MySQL 8, Python 3.10 이상, Node.js 22 이상, [Ollama](https://ollama.com/download)가 필요합니다.

MySQL 아이디와 비밀번호는 `backend/db.properties`에 적습니다. `hanbit_library` 데이터베이스와 테이블은 Spring 서버를 처음 켤 때 자동으로 만들어집니다. 다른 PC로 옮겨 이 파일이 없다면 아래 내용으로 새로 만드세요.

```properties
spring.datasource.username=아이디
spring.datasource.password=비밀번호
```

패키지와 언어 모델은 처음 한 번만 설치합니다.

```powershell
cd chatbot
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
cd ..\frontend
npm.cmd install
ollama pull exaone3.5:2.4b
ollama pull bge-m3
```

## 실행

이 폴더에서 터미널 3개를 열고 하나씩 실행한 뒤 http://localhost:5173 을 엽니다.

```powershell
cd backend; .\mvnw.cmd spring-boot:run
```

```powershell
cd chatbot; .venv\Scripts\python -m uvicorn main:app --port 8001
```

```powershell
cd frontend; npm.cmd run dev
```

다른 화면을 쓰려면 `frontend` 대신 `front_end2`, `front_end3`, `frontend_nextjs` 중 하나에서 `npm.cmd install`을 한 번 하고 `npm.cmd run dev`를 실행합니다.

## AI 모델 선택

채팅창 오른쪽 위에서 답변할 모델을 고릅니다.

| 선택 | 특징 | 준비 |
|---|---|---|
| Ollama (기본) | 이 PC에서 실행, 무료. 작은 모델이라 틀린 답을 할 수 있음 | 위의 `ollama pull` |
| Claude | 더 정확함. 사용량만큼 요금 발생, 질문과 안내문이 Anthropic으로 전송됨 | 아래의 API 인증 |

- 안내문 검색에는 어느 쪽을 골라도 Ollama의 `bge-m3`를 쓰므로 **Ollama는 항상 켜져 있어야 합니다.**
- 내 대여와 반납일은 AI를 거치지 않고 DB 값을 그대로 보여줍니다.
- 모델을 바꾸려면 챗봇 터미널에서 `$env:OLLAMA_MODEL` 또는 `$env:CLAUDE_MODEL`을 설정하고 서버를 켭니다.
- `exaone3.5`는 비상업적 용도로만 쓸 수 있는 라이선스입니다. 상업 서비스에는 다른 모델을 쓰세요.

### Claude API 인증

둘 중 하나를 한 뒤 터미널을 새로 열어 챗봇 서버를 다시 켭니다.

- `ant auth login`으로 Claude Console에 로그인 ([설치 파일](https://github.com/anthropics/anthropic-cli/releases)). `ANTHROPIC_API_KEY`가 설정되어 있으면 그 키가 우선하므로 먼저 지웁니다. Claude Code를 함께 쓴다면, Claude Code가 자체 로그인 만료를 알릴 때 먼저 `/login`을 하세요. 그러지 않으면 Claude Code가 이 Console 계정으로 전환되어 대화 내용이 전송되고 요금이 청구될 수 있습니다.
- [Console에서 만든 API 키](https://platform.claude.com/settings/keys)를 Windows 환경 변수 `ANTHROPIC_API_KEY`에 저장. 키를 파일에 적거나 공유하지 마세요.

## 내용 바꾸기

- **안내문**: `chatbot/docs/*.md`를 고치고 챗봇 서버를 다시 켭니다. `## 제목` 단위로 검색됩니다.
- **대여 규칙**: `backend`의 `LoanService.java`에서 바꾸고 `docs/대여안내.md`도 맞춥니다.
- **데이터 초기화**: Spring 서버를 끄고 MySQL에서 `DROP DATABASE hanbit_library;`를 실행합니다. 회원과 대여 내역이 모두 지워집니다.

운영 시간, 휴관일, 도서 목록은 예시입니다.

## 테스트

Spring 테스트는 별도의 `hanbit_library_test` 데이터베이스를 사용하고, 챗봇 테스트는 Ollama가 켜져 있어야 합니다.

```powershell
cd backend; .\mvnw.cmd test
```

```powershell
cd chatbot; .venv\Scripts\python -m pytest
```

## 실제 서비스로 공개하기 전에

- 로그인하지 않아도 챗봇을 쓸 수 있으므로 요청 횟수 제한을 추가해야 Claude 요금이 늘거나 서버가 느려지는 것을 막을 수 있습니다.
- FastAPI는 외부에 열지 말고 Spring만 접속하게 둡니다.
- 이 데이터베이스만 쓸 수 있는 MySQL 계정을 따로 만들고 강한 비밀번호를 쓰며, HTTPS를 적용합니다.

## front_end3 작성 단계

`front_end3`를 처음부터 만드는 순서입니다. 다른 파일이 가져다 쓰는 파일부터 만들고, 화면은 기능을 하나씩 붙여 갑니다. 각 소스 파일 첫머리의 `[3단계]` 같은 번호가 아래 번호와 같습니다.

### 1단계. 폴더와 패키지

새 폴더를 만들고 그 안에서 차례로 실행합니다.

```powershell
npm.cmd init -y
npm.cmd install react react-dom
npm.cmd install -D typescript vite @vitejs/plugin-react @types/react @types/react-dom
```

`package.json`에서 `type`과 `scripts`를 아래처럼 바꿉니다. `dev`는 개발 서버를 켜고, `build`는 타입을 검사한 뒤 배포용 파일을 만듭니다.

```json
"type": "module",
"scripts": {
  "dev": "vite",
  "build": "tsc && vite build"
}
```

### 2단계. 설정 파일

- [tsconfig.json](front_end3/tsconfig.json): TypeScript 검사 규칙
- [vite.config.ts](front_end3/vite.config.ts): 포트 5175, `/api` 요청을 Spring(8080)으로 넘기는 설정
- [index.html](front_end3/index.html): React가 화면을 그릴 빈 자리(`root`)

### 3단계. 데이터 타입

[src/types.ts](front_end3/src/types.ts)에 서버가 보내는 데이터의 형태를 `User`, `Book`, `Loan`, `ChatReply`로 정의합니다.

### 4단계. 서버 통신

[src/api.ts](front_end3/src/api.ts)에 서버를 부르는 `api()` 함수를 만듭니다. 토큰 전달과 오류 처리도 여기서 합니다.

**확인:** `npx.cmd tsc`를 실행했을 때 오류가 없어야 합니다.

### 5단계. 시작 파일

[src/main.tsx](front_end3/src/main.tsx)를 만듭니다. `src/style.css`는 빈 파일로 두고, `src/App.tsx`는 제목만 넣어 시작합니다.

```tsx
export default function App() {
  return <h1>한빛 도서관</h1>
}
```

**확인:** `npm.cmd run dev`를 실행하고 http://localhost:5175 에서 제목이 보여야 합니다. 이미 켜 둔 `front_end3` 서버가 있으면 포트가 겹치므로 먼저 끕니다.

### 6단계. 도서 목록과 검색

[src/App.tsx](front_end3/src/App.tsx)에 `books`, `keyword`, `notice` 상태와 `loadBooks`를 만들고 목록을 그립니다. `showError`는 우선 오류 문장만 보여 주게 만듭니다.

**확인:** Spring 서버를 켜면 책이 나오고 검색이 됩니다.

### 7단계. 로그인과 회원가입

[src/AuthDialog.tsx](front_end3/src/AuthDialog.tsx)를 만들고 `App.tsx`에 `user`, `authOpen`, `changeUser`를 추가합니다. `showError`에는 로그인 만료 처리를 더합니다.

**확인:** 가입하면 이름이 보이고, 새로 고침해도 로그인이 유지됩니다.

### 8단계. 대여와 반납

`App.tsx`에 `loans`, `busy` 상태와 `change`, `rent`, `giveBack`을 추가하고 '내 대여' 목록을 그립니다.

**확인:** 대여하면 남은 권수가 줄고, 반납하면 다시 늘어납니다.

### 9단계. 안내 도우미

[src/Chat.tsx](front_end3/src/Chat.tsx)를 만들어 `App.tsx`에 넣습니다.

**확인:** FastAPI와 Ollama를 켜고 "대여 기간은 며칠이에요?"라고 물으면 답이 나옵니다.

### 10단계. 꾸미기

[src/style.css](front_end3/src/style.css)를 색, 배치, 버튼, 휴대폰 화면 순서로 작성합니다.

### 11단계. 최종 검사

`npm.cmd run build`가 오류 없이 끝나면 완성입니다.
