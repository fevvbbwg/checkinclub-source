package com.checkinclub.checkinclub_back.domain.personal.calendar.entity;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarScheduleStatus;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "calendar_schedule", indexes = {
        @Index(name = "idx_calendar_schedule_queue", columnList = "status,next_attempt_at")})
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CalendarSchedule extends BaseEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "action_id", nullable = false)
    @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.CASCADE)
    private Action action;
    @Column(nullable = false)
    private Instant startsAt;
    @Column(nullable = false)
    private Instant endsAt;
    @Builder.Default
    @Column(nullable = false, unique = true, length = 40)
    private String eventId = "cic" + UUID.randomUUID().toString().replace("-", "");
    private String calendarId;
    private String accountVersion;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private CalendarScheduleStatus status = CalendarScheduleStatus.DRAFT;
    @Builder.Default
    private boolean desiredPresent = true;
    private int revision;
    private int attemptCount;
    private Instant nextAttemptAt;
    private Instant leaseUntil;
    private String leaseToken;
    @Column(length = 200)
    private String lastError;

    public void queue(String version) {
        this.accountVersion = version;
        this.desiredPresent = true;
        this.revision++;
        this.status = CalendarScheduleStatus.PENDING;
        this.nextAttemptAt = null;
        this.attemptCount = 0;
        this.lastError = null;
    }
    public void cancel() {
        this.desiredPresent = false;
        this.revision++;
        this.status = this.status == CalendarScheduleStatus.DRAFT
                ? CalendarScheduleStatus.CANCELLED : CalendarScheduleStatus.PENDING;
        this.nextAttemptAt = null;
        this.attemptCount = 0;
    }
    public void claim() {
        this.status = CalendarScheduleStatus.PROCESSING;
        this.leaseUntil = Instant.now().plusSeconds(90);
        this.leaseToken = UUID.randomUUID().toString();
        this.attemptCount++;
    }
    public void bindCalendar(String targetCalendar) { this.calendarId = targetCalendar; }
    public void retry(String version) {
        this.accountVersion = version;
        this.status = CalendarScheduleStatus.PENDING;
        this.nextAttemptAt = null;
        this.attemptCount = 0;
        this.revision++;
    }
    public void succeeded(int claimedRevision, String targetCalendar) {
        this.calendarId = targetCalendar;
        this.leaseUntil = null;
        this.lastError = null;
        this.status = this.revision != claimedRevision ? CalendarScheduleStatus.PENDING
                : this.desiredPresent ? CalendarScheduleStatus.SYNCED : CalendarScheduleStatus.CANCELLED;
    }
    public void failed(int claimedRevision, String error) {
        this.leaseUntil = null;
        this.lastError = error;
        this.status = this.revision != claimedRevision ? CalendarScheduleStatus.PENDING : CalendarScheduleStatus.FAILED;
        this.nextAttemptAt = Instant.now().plusSeconds(Math.min(3600, 30L << Math.min(attemptCount, 6)));
    }
    public void abandon(String error) {
        this.status = CalendarScheduleStatus.CANCELLED;
        this.leaseUntil = null;
        this.lastError = error;
    }
}
