package kr.hanbit.library.loan;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import kr.hanbit.library.loan.LoanService.LoanView;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** 회원 번호는 항상 로그인 토큰에서 꺼내므로 본인 내역만 다룰 수 있다. */
@RestController
@RequestMapping("/api/loans")
public class LoanController {

    record RentRequest(@NotNull(message = "책을 선택하세요.") Long bookId) {}

    private final LoanService service;

    LoanController(LoanService service) {
        this.service = service;
    }

    @GetMapping("/me")
    List<LoanView> myLoans(@AuthenticationPrincipal Jwt jwt) {
        return service.currentLoans(memberId(jwt));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    LoanView rent(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody RentRequest request) {
        return service.rent(memberId(jwt), request.bookId());
    }

    @PostMapping("/{id}/return")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void giveBack(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        service.giveBack(memberId(jwt), id);
    }

    private static Long memberId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }
}
