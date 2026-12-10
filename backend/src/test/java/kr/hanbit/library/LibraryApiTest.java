package kr.hanbit.library;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.time.LocalDate;
import kr.hanbit.library.book.Book;
import kr.hanbit.library.book.BookRepository;
import kr.hanbit.library.loan.Loan;
import kr.hanbit.library.loan.LoanRepository;
import kr.hanbit.library.member.MemberRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** 실제 데이터와 섞이지 않도록 별도의 hanbit_library_test 데이터베이스를 쓴다. */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:mysql://${DB_HOST:localhost:3306}/hanbit_library_test?createDatabaseIfNotExist=true",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "chatbot.url=http://127.0.0.1:1"})
@AutoConfigureMockMvc
class LibraryApiTest {

    @Autowired MockMvc mvc;
    @Autowired BookRepository books;
    @Autowired LoanRepository loans;
    @Autowired MemberRepository members;

    @Test
    void 대여하면_재고가_줄고_반납하면_돌아온다() throws Exception {
        String token = join("rent01");
        Long book = books.save(new Book("재고시험", "저자", 1)).getId();

        String loan = rent(token, book).andExpect(status().isCreated())
                .andExpect(jsonPath("$.dueDate").value(LocalDate.now().plusDays(14).toString()))
                .andReturn().getResponse().getContentAsString();
        rent(join("rent02"), book).andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("모두 대여 중인 책입니다."));

        int loanId = JsonPath.read(loan, "$.id");
        giveBack(token, loanId).andExpect(status().isNoContent());
        giveBack(token, loanId).andExpect(status().isNotFound());
        mvc.perform(get("/api/books").param("keyword", "재고시험"))
                .andExpect(jsonPath("$[0].availableCopies").value(1));
    }

    @Test
    void 다른_회원의_대여는_보거나_반납할_수_없다() throws Exception {
        String other = join("other1");
        Long book = books.save(new Book("권한시험", "저자", 1)).getId();
        String loan = rent(join("owner1"), book).andReturn().getResponse().getContentAsString();

        mvc.perform(get("/api/loans/me").header("Authorization", other)).andExpect(jsonPath("$", hasSize(0)));
        giveBack(other, JsonPath.read(loan, "$.id")).andExpect(status().isNotFound());
        mvc.perform(get("/api/loans/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void 다섯_권을_넘거나_연체_중이면_빌릴_수_없다() throws Exception {
        String token = join("limit1");
        for (int i = 0; i < 5; i++) {
            rent(token, books.save(new Book("한도" + i, "저자", 1)).getId()).andExpect(status().isCreated());
        }
        Long extra = books.save(new Book("여섯째", "저자", 1)).getId();
        rent(token, extra).andExpect(status().isConflict());

        String late = join("late01");
        Book old = books.save(new Book("연체", "저자", 1));
        loans.save(new Loan(members.findByUsername("late01").orElseThrow(), old,
                LocalDate.now().minusDays(15), LocalDate.now().minusDays(1)));
        rent(late, extra).andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("연체 중인 책을 먼저 반납해 주세요."));
    }

    @Test
    void 잘못된_가입과_로그인은_안내문과_함께_거절한다() throws Exception {
        join("dupe01");
        send("/api/auth/signup", account("dupe01")).andExpect(status().isConflict());
        send("/api/auth/signup", account("가")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("아이디는 영문 소문자와 숫자 4~20자입니다."));
        send("/api/auth/login", "{\"username\":\"dupe01\",\"password\":\"wrong-pass\"}")
                .andExpect(status().isUnauthorized());
    }

    @Test
    void 챗봇_서버가_꺼져_있으면_503으로_안내한다() throws Exception {
        send("/api/chat", "{\"question\":\"안녕\",\"model\":\"ollama\",\"history\":[]}").andExpect(status().isServiceUnavailable());
    }

    private String join(String username) throws Exception {
        send("/api/auth/signup", account(username)).andExpect(status().isCreated());
        String body = send("/api/auth/login", account(username)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + JsonPath.read(body, "$.token");
    }

    private static String account(String username) {
        return "{\"username\":\"%s\",\"password\":\"test-pass-1\",\"name\":\"시험\"}".formatted(username);
    }

    private ResultActions send(String url, String json) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private ResultActions rent(String token, Long bookId) throws Exception {
        return mvc.perform(post("/api/loans").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"bookId\":" + bookId + "}"));
    }

    private ResultActions giveBack(String token, int loanId) throws Exception {
        return mvc.perform(post("/api/loans/" + loanId + "/return").header("Authorization", token));
    }
}
