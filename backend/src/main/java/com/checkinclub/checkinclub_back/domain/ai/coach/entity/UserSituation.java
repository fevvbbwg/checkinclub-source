package com.checkinclub.checkinclub_back.domain.ai.coach.entity;

import com.checkinclub.checkinclub_back.domain.ai.coach.enums.SituationType;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

/** 기간이 있는 상황 모드. 끝난 날이 지나면 저절로 빠진다 */
@Entity
@Table(name = "user_situations")
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
public class UserSituation extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "situation_id")
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private SituationType type;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(length = 100)
    private String note;

    public boolean isActiveOn(LocalDate date) {
        return !date.isBefore(startDate) && !date.isAfter(endDate);
    }

    /** 어제로 끝낸다. 어제 이전에 시작한 상황에만 쓴다 */
    public void endBefore(LocalDate today) {
        this.endDate = today.minusDays(1);
    }
}
