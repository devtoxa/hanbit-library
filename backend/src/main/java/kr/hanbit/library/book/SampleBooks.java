package kr.hanbit.library.book;

import java.util.List;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

/** 처음 실행할 때만 예시 도서를 넣는다. */
@Component
class SampleBooks implements CommandLineRunner {

    private final BookRepository books;

    SampleBooks(BookRepository books) {
        this.books = books;
    }

    @Override
    public void run(String... args) { //서버가 실행된 때 딱 한번 실행, 스프링 준비가 끝난 직후에 자동 실행, 개발자가 직접 run()호출하지 않음
        if (books.count() > 0) {
            return;
        }
        books.saveAll(List.of(
                new Book("어린 왕자", "생텍쥐페리", 3),
                new Book("데미안", "헤르만 헤세", 2),
                new Book("동물농장", "조지 오웰", 2),
                new Book("1984", "조지 오웰", 1),
                new Book("운수 좋은 날", "현진건", 2),
                new Book("메밀꽃 필 무렵", "이효석", 1),
                new Book("날개", "이상", 1),
                new Book("하늘과 바람과 별과 시", "윤동주", 3)));
    }
}
