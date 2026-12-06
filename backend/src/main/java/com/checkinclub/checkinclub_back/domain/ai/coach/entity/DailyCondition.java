package com.checkinclub.checkinclub_back.domain.ai.coach.entity;

import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

/** 하루 컨디션. 사용자 · 날짜당 1건 */
@Entity
@Table(name = "daily_conditions")
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
public class DailyCondition extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "condition_id")
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "condition_date", nullable = false)
    private LocalDate date;

    // 1 아주 나쁨 ~ 5 아주 좋음
    @Column(nullable = false)
    private Integer score;

    @Column(length = 100)
    private String note;

    public void update(int score, String note) {
        this.score = score;
        this.note = note;
    }
}
