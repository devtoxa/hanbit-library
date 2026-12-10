package kr.hanbit.library.loan;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LoanRepository extends JpaRepository<Loan, Long> {

    @EntityGraph(attributePaths = "book")
    List<Loan> findByMemberIdAndReturnedDateIsNullOrderByDueDate(Long memberId);

    Optional<Loan> findByIdAndMemberIdAndReturnedDateIsNull(Long id, Long memberId);
}
