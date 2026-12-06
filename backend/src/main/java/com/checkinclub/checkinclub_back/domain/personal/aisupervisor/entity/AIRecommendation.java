package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.entity;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "ai_recommendations", indexes = {
        @Index(name = "idx_rec_user_status", columnList = "user_id, status")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AIRecommendation extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "recommendation_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "intervention_id", nullable = false)
    private AIIntervention intervention;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "recommended_title", nullable = false, length = 200)
    private String recommendedTitle;

    @Column(name = "recommended_description", columnDefinition = "TEXT")
    private String recommendedDescription;

    @Column(name = "recommended_recurrence_rule", length = 50)
    private String recommendedRecurrenceRule;

    @Column(name = "ai_reasoning", columnDefinition = "TEXT")
    private String aiReasoning;

    @Column(name = "created_action_id")
    private Long createdActionId;

    // AI가 예측한 성공 가능성 (0~100)
    @Column(name = "expected_success_rate", precision = 5, scale = 2)
    private BigDecimal expectedSuccessRate;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = "PENDING";

    // 승인 후 생성된 Goal ID
    @Column(name = "created_goal_id")
    private Long createdGoalId;

    @Column(name = "original_goal_id")
    private Long originalGoalId;

    // 재설계 대상 기존 액션 ID
    @Column(name = "original_action_id")
    private Long originalActionId;

}