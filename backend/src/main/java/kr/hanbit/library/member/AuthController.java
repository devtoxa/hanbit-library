package kr.hanbit.library.member;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.time.Instant;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController { //회원가입 로그인 API
    // 회원가입
    record SignupRequest( // 회원가입 요청
            @NotNull(message = "아이디를 입력하세요.")
            @Pattern(regexp = "[a-z0-9]{4,20}", message = "아이디는 영문 소문자와 숫자 4~20자입니다.")
            String username,
            @NotNull(message = "비밀번호를 입력하세요.")
            @Pattern(regexp = "[!-~]{8,64}", message = "비밀번호는 공백 없는 영문, 숫자, 기호 8~64자입니다.")
            String password,
            @NotBlank(message = "이름을 입력하세요.")
            @Size(max = 30, message = "이름은 30자 이하입니다.")
            String name) {}

    //로그인 요청
    record LoginRequest(@NotNull(message = "아이디를 입력하세요.") String username,
                        @NotNull(message = "비밀번호를 입력하세요.") String password) {}

    //로그인 응답
    record LoginResponse(String token, String name) {}

    //의존성 주입
    private final MemberRepository members;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;

    // 생성자로 의존성 주입
    AuthController(MemberRepository members, PasswordEncoder passwordEncoder, JwtEncoder jwtEncoder) {
        this.members = members;
        this.passwordEncoder = passwordEncoder;
        this.jwtEncoder = jwtEncoder;
    }

    // 회원가입
    @PostMapping("/signup")
    @ResponseStatus(HttpStatus.CREATED)
    void signup(@Valid @RequestBody SignupRequest request) {
        try {
            members.saveAndFlush(new Member(
                    request.username(), passwordEncoder.encode(request.password()), request.name().strip()));
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 사용 중인 아이디입니다.");
        }
    }

    // 로그인
    @PostMapping("/login")
    LoginResponse login(@Valid @RequestBody LoginRequest request) {
        Member member = members.findByUsername(request.username())
                .filter(m -> passwordEncoder.matches(request.password(), m.getPasswordHash())) // 비밀번 맞으면 유지
                .orElseThrow(() -> new ResponseStatusException( // 비어 있으면 401 예회 발생
                        HttpStatus.UNAUTHORIZED, "아이디 또는 비밀번호가 올바르지 않습니다."));

        // JWT 내용(클레임) 만들기
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(member.getId().toString())  //이토큰의 주인=회원ID
                .issuedAt(now)      //iat 발급 시각
                .expiresAt(now.plus(Duration.ofHours(2)))  //2시간 뒤 만료
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build(); // HS256 비밀키로  생성
        String token = jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue(); // 토큰생성
        return new LoginResponse(token, member.getName());  //토큰과 함께 이름 돌려줌
    }
    /*
    * 전체 흐름
    * [회원가입] POST /api/auth/signup  {username, password, name}
   → 검증 → 비밀번호 해시 → DB 저장 → 201

    [로그인]   POST /api/auth/login   {username, password}
   → 회원 조회 → 비밀번호 비교 → JWT 발급 → {token, name}

    [이후 요청] POST /api/chat
   Authorization: Bearer <token>
   → 스프링 시큐리티가 서명과 만료 시간 검증
   → @AuthenticationPrincipal Jwt jwt 로 전달 (jwt.getSubject() = 회원 id)
   → 챗봇에도 같은 토큰을 넘김
    */
}
