package kr.hanbit.library.book;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController // @Controller+ ResponseBody  HTML화면이 아닌 JSON으로 반환
public class BookController {

    private final BookRepository books;

    BookController(BookRepository books) {
        this.books = books;
    }

    @GetMapping("/api/books")
    List<Book> search(@RequestParam(defaultValue = "") String keyword) {
        String k = keyword.strip();
        return books.findByTitleContainingIgnoreCaseOrAuthorContainingIgnoreCaseOrderByTitle(k, k);
    }
}
