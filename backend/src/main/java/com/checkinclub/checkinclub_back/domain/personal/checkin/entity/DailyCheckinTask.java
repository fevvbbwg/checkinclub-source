package com.checkinclub.checkinclub_back.domain.personal.checkin.entity;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionKind;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.enums.TaskStatus;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;


@Entity
@Table(name = "daily_checkin_tasks", indexes = {
        @Index(name = "idx_task_user_date", columnList = "user_id, task_date"),
        @Index(name = "idx_task_action_date", columnList = "action_id, task_date"),
        @Index(name = "idx_task_goal_date", columnList = "goal_id, task_date")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DailyCheckinTask extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "task_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "action_id", nullable = false)
    private Action action;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "goal_id", nullable = false)
    private Goal goal;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "task_date", nullable = false)
    private LocalDate taskDate;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "action_kind", nullable = false, length = 20)
    private ActionKind actionKind;

    @Column(name = "verification_method", nullable = false, length = 30)
    private String verificationMethod;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private ActionTaskStatusType status = ActionTaskStatusType.PENDING;

    @Column(name = "due_at")
    private LocalDateTime dueAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    public void complete() {
        this.status = ActionTaskStatusType.COMPLETED;
        this.completedAt = LocalDateTime.now();
    }

    public void skip() {
        this.status = ActionTaskStatusType.SKIPPED;
    }

    public void miss() {
        this.status = ActionTaskStatusType.MISSED;
    }

    public boolean isCompleted() {
        return this.status == ActionTaskStatusType.COMPLETED;
    }
}