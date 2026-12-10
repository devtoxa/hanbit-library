package kr.hanbit.library.loan;

import java.time.LocalDate;
import java.util.List;
import kr.hanbit.library.book.Book;
import kr.hanbit.library.book.BookRepository;
import kr.hanbit.library.member.Member;
import kr.hanbit.library.member.MemberRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** 대여 규칙. 값을 바꾸면 chatbot/docs/대여안내.md 도 함께 고친다. */
@Service
public class LoanService {

    static final int MAX_LOANS = 5;
    static final int LOAN_DAYS = 14;

    public record LoanView(Long id, Long bookId, String title, LocalDate loanDate, LocalDate dueDate,
                           boolean overdue) {
        static LoanView of(Loan loan) {
            return new LoanView(loan.getId(), loan.getBook().getId(), loan.getBook().getTitle(),
                    loan.getLoanDate(), loan.getDueDate(), loan.getDueDate().isBefore(LocalDate.now()));
        }
    }

    private final LoanRepository loans;
    private final BookRepository books;
    private final MemberRepository members;

    LoanService(LoanRepository loans, BookRepository books, MemberRepository members) {
        this.loans = loans;
        this.books = books;
        this.members = members;
    }

    @Transactional(readOnly = true)
    public List<LoanView> currentLoans(Long memberId) {
        return loans.findByMemberIdAndReturnedDateIsNullOrderByDueDate(memberId).stream()
                .map(LoanView::of).toList();
    }

    @Transactional
    public LoanView rent(Long memberId, Long bookId) {
        Member member = lockMember(memberId);
        // 잠근 뒤에 책을 읽어야 최신 재고를 본다.
        Book book = books.findByIdForUpdate(bookId).orElseThrow(() -> notFound("없는 책입니다."));
        List<Loan> current = loans.findByMemberIdAndReturnedDateIsNullOrderByDueDate(memberId);
        LocalDate today = LocalDate.now();

        if (current.stream().anyMatch(l -> l.getDueDate().isBefore(today))) {
            throw conflict("연체 중인 책을 먼저 반납해 주세요.");
        }
        if (current.size() >= MAX_LOANS) {
            throw conflict("한 번에 " + MAX_LOANS + "권까지 빌릴 수 있습니다.");
        }
        if (current.stream().anyMatch(l -> l.getBook().getId().equals(bookId))) {
            throw conflict("이미 빌린 책입니다.");
        }
        if (book.getAvailableCopies() == 0) {
            throw conflict("모두 대여 중인 책입니다.");
        }
        book.takeCopy();
        return LoanView.of(loans.save(new Loan(member, book, today, today.plusDays(LOAN_DAYS))));
    }

    @Transactional
    public void giveBack(Long memberId, Long loanId) {
        lockMember(memberId);
        Loan loan = loans.findByIdAndMemberIdAndReturnedDateIsNull(loanId, memberId)
                .orElseThrow(() -> notFound("대여 중인 내역이 없습니다."));
        books.findByIdForUpdate(loan.getBook().getId()).orElseThrow().returnCopy();
        loan.markReturned(LocalDate.now());
    }

    private Member lockMember(Long memberId) {
        return members.findByIdForUpdate(memberId).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "다시 로그인해 주세요."));
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private static ResponseStatusException notFound(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }
}
