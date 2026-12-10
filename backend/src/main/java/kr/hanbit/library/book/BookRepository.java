package kr.hanbit.library.book;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface BookRepository extends JpaRepository<Book, Long> {

    List<Book> findByTitleContainingIgnoreCaseOrAuthorContainingIgnoreCaseOrderByTitle(String title, String author);

    /** 마지막 한 권을 두 사람이 동시에 빌리지 못하도록 잠근다. */
    @Lock(LockModeType.PESSIMISTIC_WRITE) // 조회할때 해당 행(row)에 쓰기 잠금을 건다
    @Query("select b from Book b where b.id = :id") // JPQL findById() 같음
    Optional<Book> findByIdForUpdate(Long id); //행잠금 조회시 사용, SELECT * from book where id=? FOR UPDATE
}
