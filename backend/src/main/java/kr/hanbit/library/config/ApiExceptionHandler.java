package kr.hanbit.library.config;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** 오류를 {"status": ..., "detail": "사용자에게 보여줄 문장"} 형태로 응답한다. */
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    // ApiExceptionHandler
    /*
    프로젝트 전체의 오류 응답을 한 가지 JSON 형식으로 맞춰 주는 전역 예외 처리기입니다.
    특히 입력값 검증에 실패했을 때, 검증 어노테이션에 적어 둔 message("질문을 입력하세요.
    " 등)가 화면에 그대로 전달
    모든 컨트롤러에서 발생한 예외를 여기서 한꺼번에 처리하겠다는 뜻
    @ControllerAdvice와 @ResponseBody를 합친 것이므로, 처리 결과가 JSON으로 응답됨
    이 클래스가 없으면 컨트롤러마다 try-catch로 오류 응답을 직접 만들어야 함.
    */

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid( //@Valid 검증에 실패했을 때 스프링이 자동으로 호출하는
                                                                   //부모 클래스(ResponseEntityExceptionHandler)에 원래 있던 메서드를 재정의해서,
                                                                   // 응답의 detail에 사용자가 이해할 수 있는 한국어 메시지를 넣도록 바꿈
            MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        ex.getBody().setDetail(ex.getBindingResult().getAllErrors().getFirst().getDefaultMessage());
        return super.handleMethodArgumentNotValid(ex, headers, status, request);
    }
}
