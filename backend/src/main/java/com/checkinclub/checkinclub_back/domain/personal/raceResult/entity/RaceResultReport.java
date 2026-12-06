package com.checkinclub.checkinclub_back.domain.personal.raceResult.entity;

import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.List;

@Entity
@Table(name = "race_result_reports", indexes = {
        @Index(name = "idx_race_result_goal", columnList = "goal_id")
})
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class RaceResultReport extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "report_id")
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "goal_id", nullable = false, unique = true)
    private Goal goal;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "final_completion_rate")
    private double finalCompletionRate;

    @Column(name = "total_checkins")
    private int totalCheckins;

    @Column(name = "successful_checkins")
    private int successfulCheckins;

    @Column(name = "longest_streak")
    private int longestStreak;

    @Column(name = "total_days")
    private int totalDays;

    @Column(name = "active_days")
    private int activeDays;

    @Column(name = "ai_redesign_count")
    private int aiRedesignCount;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "top_failure_reasons", columnDefinition = "jsonb")
    private List<String> topFailureReasons;

    @Column(name = "next_action_recommendation", columnDefinition = "TEXT")
    private String nextActionRecommendation;

    @Column(name = "encouragement_message", columnDefinition = "TEXT")
    private String encouragementMessage;

    @Column(name = "result_status", length = 20)
    private String status;
}
