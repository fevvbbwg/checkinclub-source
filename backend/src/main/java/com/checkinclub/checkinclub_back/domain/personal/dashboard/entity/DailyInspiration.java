package com.checkinclub.checkinclub_back.domain.personal.dashboard.entity;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

@Entity
@Table(name = "daily_inspirations", uniqueConstraints = {
        @UniqueConstraint(name = "uk_inspiration_user_date", columnNames = {"user_id", "target_date"})
}, indexes = {
        @Index(name = "idx_inspiration_user_date", columnList = "user_id, target_date")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DailyInspiration extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "target_date", nullable = false)
    private LocalDate targetDate;

    @Column(nullable = false, length = 1000)
    private String quote;

    @Column(length = 200)
    private String author;

    @Column(name = "ai_advice", length = 2000)
    private String aiAdvice;
}
