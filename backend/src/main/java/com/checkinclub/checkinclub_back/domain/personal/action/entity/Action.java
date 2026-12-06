package com.checkinclub.checkinclub_back.domain.personal.action.entity;

import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionKind;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "actions", indexes = {
        @Index(name = "idx_goal_status", columnList = "goal_id, status"),
        @Index(name = "idx_user_status", columnList = "user_id, status"),
        @Index(name = "idx_next_due", columnList = "next_checkin_due")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Action extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "action_id")
    private Long id;

    @Column(name = "sequence_order")
    private Integer sequenceOrder;

    @Column(name = "milestone_name", length = 100)
    private String milestoneName;

    @Column(columnDefinition = "TEXT")
    private String rationale;

    // 한 번에 걸리는 시간(분). 모르면 비워 둔다
    @Column(name = "estimated_minutes")
    private Integer estimatedMinutes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "goal_id", nullable = false)
    private Goal goal;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "recurrence_rule", columnDefinition = "TEXT")
    @Builder.Default
    private String recurrenceRule = "DAILY";

    @Column(name = "next_checkin_due")
    private LocalDateTime nextCheckinDue;

    @Column(name = "replaced_action_id")
    private Long replacedActionId;

    @Column(name = "candidate_group_id")
    private Long candidateGroupId;

    @Column(name = "verification_method", nullable = false, length = 30)
    @Builder.Default
    private String verificationMethod = "CHECK_ONLY";

    @Column(name = "verification_guide", columnDefinition = "TEXT")
    private String verificationGuide;

    @Column(name = "difficulty_level")
    @Builder.Default
    private Integer difficultyLevel = 1;

    @Column(name = "current_streak")
    @Builder.Default
    private Integer currentStreak = 0;

    @Column(name = "successful_checkins")
    @Builder.Default
    private Integer successfulCheckins = 0;

    @Column(name = "total_checkins")
    @Builder.Default
    private Integer totalCheckins = 0;

    @Column(name = "completion_rate", precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal completionRate = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    @Builder.Default
    private ActionStatus status = ActionStatus.ACTIVE;

    @Column(name = "consecutive_failures")
    @Builder.Default
    private Integer consecutiveFailures = 0;

    @Enumerated(EnumType.STRING)
    @Column(name = "action_kind", nullable = false, length = 20)
    @Builder.Default
    private ActionKind kind = ActionKind.EXECUTION;

    public void failAction() {
        this.currentStreak = 0;
        this.consecutiveFailures++;
    }

    public void successAction() {
        this.consecutiveFailures = 0;
    }

    public boolean needsRedesign() {
        return this.consecutiveFailures >= 3;
    }

    public void recordCheckIn(boolean isSuccess) {
        this.totalCheckins++;

        if (isSuccess) {
            this.successfulCheckins++;
            this.currentStreak++;
        } else {
            this.currentStreak = 0;
        }

        updateCompletionRate();
    }

    private void updateCompletionRate() {
        if (this.totalCheckins > 0) {
            this.completionRate = BigDecimal.valueOf(this.successfulCheckins)
                    .divide(BigDecimal.valueOf(this.totalCheckins), 2, java.math.RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(100));
        }
    }

    public boolean isActive() {
        return ActionStatus.ACTIVE.equals(this.status);
    }

    public boolean isOverdue() {
        return this.nextCheckinDue != null &&
                this.nextCheckinDue.isBefore(LocalDateTime.now());
    }
}