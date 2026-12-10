package kr.hanbit.library.book;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

@Entity
public class Book {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title; // 제목

    @Column(nullable = false)
    private String author;  //저장

    private int totalCopies; //전체보유권수
    private int availableCopies; //혀냊 재출가능 권수

    protected Book() {}

    public Book(String title, String author, int copies) {
        this.title = title;
        this.author = author;
        this.totalCopies = copies;
        this.availableCopies = copies;
    }

    public void takeCopy() { //대출
        if (availableCopies <= 0) {
            throw new IllegalStateException("대출 가능한 책이 없습니다.");
        }
        availableCopies--;
    }
    public void returnCopy() { //반납
        if (availableCopies >= totalCopies) {
            throw new IllegalStateException("모든 책이 이미 반납되었습니다.");
        }
        availableCopies++;
    }

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public String getAuthor() { return author; }
    public int getTotalCopies() { return totalCopies; }
    public int getAvailableCopies() { return availableCopies; }
}
