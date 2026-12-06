package com.checkinclub.checkinclub_back.domain.personal.checkin.entity;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.CheckInDifficulty;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.CheckInStatus;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "checkins", indexes = {
        @Index(name = "idx_checkin_user_date", columnList = "user_id, checkin_date"),
        @Index(name = "idx_checkin_action_date", columnList = "action_id, checkin_date"),
        @Index(name = "idx_checkin_task_date", columnList = "task_id, checkin_date")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CheckIn extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "checkin_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "task_id")
    private DailyCheckinTask task;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "action_id", nullable = false)
    private Action action;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "checkin_date", nullable = false)
    @Builder.Default
    private LocalDate checkinDate = LocalDate.now();

    @Column(name = "value_reported", precision = 10, scale = 2)
    private BigDecimal valueReported;

    @Column(columnDefinition = "TEXT")
    private String note;

    @Column(name = "proof_image_url", columnDefinition = "TEXT")
    private String proofImageUrl;

    @Column(name = "ai_feedback", columnDefinition = "TEXT")
    private String aiFeedback;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private CheckInStatus status = CheckInStatus.VERIFIED;

    @Column(name = "is_late")
    @Builder.Default
    private Boolean isLate = false;

    @Column(name = "distance_earned")
    @Builder.Default
    private Long distanceEarned = 10L;

    // 체크인 직후 사용자가 응답한 체감 난이도 (응답 안 하면 null)
    @Enumerated(EnumType.STRING)
    @Column(name = "difficulty", length = 20)
    private CheckInDifficulty difficulty;
}