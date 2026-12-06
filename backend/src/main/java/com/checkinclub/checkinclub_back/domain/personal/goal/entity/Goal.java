package com.checkinclub.checkinclub_back.domain.personal.goal.entity;

import com.checkinclub.checkinclub_back.domain.personal.goal.converter.GoalStatusConverter;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalType;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.MedalType;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.Map;

@Entity
@Table(name = "goals", indexes = {
        @Index(name = "idx_user_status", columnList = "user_id, status"),
        @Index(name = "idx_goal_type", columnList = "goal_type"),
        @Index(name = "idx_is_ai_generated", columnList = "is_ai_generated")
})
@Getter @Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Goal extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "goal_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    // 크루는 social 의 것이라 연관으로 들지 않고 id 만 든다. 컬럼명은 스키마 그대로 workspace_id.
    // 크루 정보가 필요하면 CrewDirectory 포트로 물어본다.
    @Column(name = "workspace_id")
    private Long crewId;

    @Enumerated(EnumType.STRING)
    @Column(name = "goal_type", nullable = false)
    private GoalType goalType;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "race_course", length = 100)
    private String raceCourse;

    @Column(name = "category", length = 50)
    private String category;

    @Convert(converter = GoalStatusConverter.class)
    @Builder.Default
    private GoalStatus status = GoalStatus.GOAL_ACTIVE;

    @Column(name = "is_ai_generated")
    @Builder.Default
    private Boolean isAiGenerated = false;

    @Column(name = "original_goal_id")
    private Long originalGoalId;

    @Column(name = "completion_rate", precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal completionRate = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "medal_type", length = 20)
    private MedalType medalType;

    @Column(name = "check_in_rate", precision = 5, scale = 2)
    private BigDecimal checkInRate;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    // 수정된 부분: columnDefinition 추가
    @Column(name = "is_evaluated", nullable = false, columnDefinition = "boolean default false")
    @Builder.Default
    private Boolean isEvaluated = false;

    /** 코스 수행률: EXECUTION 액션들의 체크인 완료 비율 */
    @Column(name = "action_completion_rate", precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal actionCompletionRate = BigDecimal.ZERO;

    /** 목표 진척도: typeSpecificData 기반 실제 결과 달성률 */
    @Column(name = "outcome_progress_rate", precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal outcomeProgressRate = BigDecimal.ZERO;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "type_specific_data", columnDefinition = "jsonb")
    @Builder.Default
    private Map<String, Object> typeSpecificData = new HashMap<>();

    @Column(name = "target_date" , nullable = false)
    private LocalDate targetDate;
    @Column(nullable = false)
    private LocalDate startDate;


    public long getDaysRemaining() {
        if (this.targetDate == null) return 0;
        return ChronoUnit.DAYS.between(LocalDate.now(), this.targetDate);
    }

    public String getDDayLabel() {
        if (this.targetDate == null) return "기간 없음";
        long days = getDaysRemaining();
        if (days < 0) return "D+" + Math.abs(days) + " 초과";
        if (days == 0) return "D-Day";
        return "D-" + days;
    }

    public boolean isOverdue() {
        if (this.targetDate == null) return false;
        return LocalDate.now().isAfter(this.targetDate)
                && this.status == GoalStatus.GOAL_ACTIVE;
    }
    public String getProgressMessage() {
        long daysRemaining = getDaysRemaining();

        if (status == GoalStatus.COMPLETED) {
            return "목표를 완주했어요!";
        }
        if (daysRemaining <= 0) {
            return "마감일이 되었어요. 마지막 스퍼트를 내보세요!";
        }
        return daysRemaining + "일 남았어요. 꾸준히 달려봐요!";
    }

    public void softDelete() {
        this.status = GoalStatus.DELETED;
    }

    public void updateCompletionRate(BigDecimal newRate) {
        if (newRate == null) return;
        if (newRate.compareTo(BigDecimal.ZERO) < 0) this.completionRate = BigDecimal.ZERO;
        else if (newRate.compareTo(BigDecimal.valueOf(100)) > 0) this.completionRate = BigDecimal.valueOf(100);
        else this.completionRate = newRate;
    }

    public void updateActionCompletionRate(BigDecimal newRate) {
        if (newRate == null) return;
        this.actionCompletionRate = clampRate(newRate);
    }

    public void updateOutcomeProgressRate(BigDecimal newRate) {
        if (newRate == null) return;
        this.outcomeProgressRate = clampRate(newRate);
    }

    public boolean isCompletedForEvaluation() {
        return this.status == GoalStatus.COMPLETED
                || this.completionRate.compareTo(BigDecimal.valueOf(100)) >= 0
                || this.actionCompletionRate.compareTo(BigDecimal.valueOf(100)) >= 0
                || this.outcomeProgressRate.compareTo(BigDecimal.valueOf(100)) >= 0;
    }

    public boolean isEarlyCompleted() {
        return this.completedAt != null
                && this.targetDate != null
                && this.completedAt.toLocalDate().isBefore(this.targetDate);
    }

    public void markCompleted() {
        this.status = GoalStatus.COMPLETED;
        if (this.completedAt == null) {
            this.completedAt = LocalDateTime.now();
        }
    }

    private BigDecimal clampRate(BigDecimal rate) {
        if (rate.compareTo(BigDecimal.ZERO) < 0) return BigDecimal.ZERO;
        if (rate.compareTo(BigDecimal.valueOf(100)) > 0) return BigDecimal.valueOf(100);
        return rate;
    }

}