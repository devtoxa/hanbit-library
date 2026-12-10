package kr.hanbit.library.chat;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

/** 화면의 질문을 FastAPI 챗봇으로 전달한다. 로그인했다면 토큰도 함께 넘긴다. */
/** 이 클래스는 화면(프론트엔드)과 파이썬 챗봇 서버(FastAPI) 사이의 중계자입니다.
화면은 스프링 서버(8080)에만 요청하고,
스프링이 그 요청을 검사한 뒤 챗봇 서버(8001)에 대신 전달합니다.**/
/**
브라우저 ──POST /api/chat──▶ 스프링(8080) ──POST /chat──▶ FastAPI 챗봇(8001)
         ◀──── JSON 답변 ────            ◀──── JSON 답변 ────
 **/

@RestController
public class ChatController {
    /** record : 요청/응답 형식
     * record Message(String role, String content) {}          // 이전 대화 한 건
     * record ChatRequest(String question, String model, List<Message> history) {}  // 요청
     * record ChatResponse(String answer, List<String> sources) {}  // 응답
     * record ChatError(String detail) {}                       // 챗봇의 오류 응답
     **/

    record Message( // 이전 대화 한건
            @NotNull(message = "대화 형식이 올바르지 않습니다.") // 값이 null이면 안됨
            @Pattern(regexp = "user|assistant", message = "대화 형식이 올바르지 않습니다.") String role, //값이 정규식과 맞아야 함
            @NotBlank(message = "대화 형식이 올바르지 않습니다.") //null, 빈문자열, 공백만 있는 " "를 모두 막음
            @Size(max = 8000, message = "대화가 너무 깁니다.") String content) {} //문자열 최대 길이, 즉 문자열 길이가 8000자 미만이여야함

    record ChatRequest( // 요청
            @NotBlank(message = "질문을 입력하세요.")
            @Size(max = 500, message = "질문은 500자 이하로 입력하세요.") String question,
            @NotNull(message = "AI 모델을 선택하세요.")
            @Pattern(regexp = "ollama|claude", message = "선택할 수 없는 AI 모델입니다.") String model,
            @NotNull(message = "대화 형식이 올바르지 않습니다.")
            @Size(max = 10, message = "대화가 너무 깁니다.") List<@Valid Message> history) {}

    record ChatResponse(String answer, List<String> sources) {} // 응답

    record ChatError(String detail) {} // 챗봇 오류 응답

    private static final Logger log = LoggerFactory.getLogger(ChatController.class);

    private final RestClient chatbot;

    ChatController(@Value("${chatbot.url}") String url) { // 생성자
        // 기본 구현은 HTTP/2 전환을 시도해 uvicorn과 맞지 않으므로 단순한 HTTP/1.1 구현을 쓴다.
        /*  스프링이 ChatController Bean을 만들 때 이 생성자를 호출합니다.
            생성자가 하나뿐이라 @Autowired가 필요 없습니다.
            @Value("${chatbot.url}"): 다른 Bean 대신 설정값을 주입받습니다.
            application.yml의 다음 값이 들어옵니다.
            chatbot:
                url: http://127.0.0.1:8001
        */

        var factory = new SimpleClientHttpRequestFactory();
        /* var는 Java 10부터 쓸 수 있는 지역 변수 타입 추론입니다.
           오른쪽을 보고 컴파일러가 타입을 정합니다. SimpleClientHttpRequestFactory factory = ...라고 쓴 것과 같습니다.
           SimpleClientHttpRequestFactory는 자바에 원래 들어 있는 HttpURLConnection 으로 요청을 보냅니다.
           오래되고 단순한 방식이고, HTTP/1.1만 씁니다. 그래서 업그레이드 문제가 생기지 않습니다.
           이름에 있는 "Factory"는 "HTTP 요청 객체를 만들어 주는 공장"이라는 뜻입니다. RestClient는 실제 통신을 이 공장에 맡깁니다.
         */

        // 타임아웃 설정
        factory.setConnectTimeout(Duration.ofSeconds(3)); // 연결 타임아웃 설정
        factory.setReadTimeout(Duration.ofSeconds(120));  // 읽기 타임아웃 120초 설정

        this.chatbot = RestClient.builder()  // RestClient 만들기
                .baseUrl(url)  // 기본주소 : http://127.0.0.1:8001
                .requestFactory(factory) // 위에서 만들 HTTP/1.1 + 타임아웃 설정 사용
                .build(); // 완성
    }

    @PostMapping("/api/chat") // chat() 메서드
    /** 화면에서 온 질문을 챗봇 서버로 보내고, 받은 답변을 그대로 화면에 돌려주는 역할을 수행.
    성공했을 때의 처리(try)와 실패했을 때의 처리(catch 두 개)로 나눠서 처리.
    @PostMapping("/api/chat")	POST /api/chat 요청을 이 메서드가 처리
    ChatResponse (반환 타입)	반환한 객체가 JSON으로 바뀌어 화면에 전달됨
    @AuthenticationPrincipal Jwt jwt	로그인한 사용자의 JWT 토큰. 로그인하지 않았으면 null
    @RequestBody ChatRequest request	요청 본문 JSON을 ChatRequest 객체로 변환
    @Valid	question, model, history의 검증 규칙 실행. 실패하면 이 메서드는 실행되지 않고 400 응답
    **/
    ChatResponse chat(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ChatRequest request) {
        try {
            return chatbot.post().uri("/chat") //챗봇 호출, 생성자에서 만든 RestClient로 POST 요청을 준비함, baseUrl과 합쳐서 http://127.0.0.1:8001/chat이 됨
                    .headers(h -> { if (jwt != null) h.setBearerAuth(jwt.getTokenValue()); }) // 요청 헤더를 정의하는 부분,
                        // h :해더 묶음,로그인한 사용자일 때만(jwt != null) 다음 헤더를 추가
                        // jwt.getTokenValue()는 브라우저가 스프링에 보냈던 토큰 문자열 원본입니다. 이것을 그대로 챗봇에 넘깁니다(토큰 전달). 챗봇이 질문자를 식별할 수 있음
                        // 로그인하지 않았다면 해더 없이 보냄, 챗봇은 일반 질문에만 답함

                    .body(request)  //검증을 통과한 ChatRequest를 JSON으로 바꿔 요청 본문에 넣습니다. 화면에서 받은 내용을 거의 그대로 전달
                    .retrieve()  //실제로 요청을 보내고 응답을 받음, 응답 상태 코드가 4xx나 5xx면 자동으로 예외를 던짐. 아래 catch 블록들이 이 예외를 처리
                    .body(ChatResponse.class); //응답 JSON을 ChatResponse 객체로 바꿈, { "answer": "「1984」가 있습니다.", "sources": ["1984"] }
                                               // 이 객체를 return하면 스프링이 다시 JSON으로 바꿔 브라우저에 보냄
        } catch (HttpServerErrorException.ServiceUnavailable e) { // 챗봇이 503을 보낸 경우
            // 챗봇이 보낸 이유(예: API 키 없음)를 화면에 그대로 전한다.
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    e.getResponseBodyAs(ChatError.class).detail());
        } catch (RestClientException e) { // 그 밖의 예외
            log.warn("챗봇 호출 실패", e);
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "챗봇이 지금 답변할 수 없습니다. 잠시 후 다시 시도해 주세요.");
        }
    }
}
