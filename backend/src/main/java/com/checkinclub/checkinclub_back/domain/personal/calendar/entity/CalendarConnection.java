package com.checkinclub.checkinclub_back.domain.personal.calendar.entity;

import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarConnectionStatus;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import com.checkinclub.checkinclub_back.global.crypto.EncryptedStringConverter;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "calendar_connection", indexes = {
        @Index(name = "idx_calendar_connection_status", columnList = "status")
})
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CalendarConnection extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "calendar_connection_id")
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String provider = "GOOGLE";

    @Column(name = "google_email", length = 255)
    private String googleEmail;

    private String googleSubject;

    @Builder.Default
    @Column(nullable = false, length = 36)
    private String connectionVersion = UUID.randomUUID().toString();
    @Builder.Default
    @Column(nullable = false, length = 36)
    private String accountVersion = UUID.randomUUID().toString();

    @Builder.Default
    @Column(nullable = false)
    private boolean writeGranted = false;

    @Builder.Default
    @Column(nullable = false)
    private boolean autoRegisterEnabled = false;

    private String appCalendarId;
    private boolean calendarCreationStarted;
    private Instant lastSyncAttemptAt;
    private Instant syncLeaseUntil;
    private Instant exportLeaseUntil;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    @Builder.Default
    private Map<String, Object> latestSummary = new HashMap<>();

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "refresh_token", nullable = false, columnDefinition = "TEXT")
    private String refreshToken;

    @Column(name = "last_synced_at")
    private LocalDateTime lastSyncedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private CalendarConnectionStatus status = CalendarConnectionStatus.ACTIVE;

    public void connect(String subject, String email, String newRefreshToken, boolean granted) {
        if (!subject.equals(this.googleSubject)) {
            this.accountVersion = UUID.randomUUID().toString();
            this.appCalendarId = null;
            this.autoRegisterEnabled = false;
            this.latestSummary = new HashMap<>();
            this.lastSyncedAt = null;
        }
        this.googleSubject = subject;
        this.googleEmail = email;
        if (newRefreshToken != null && !newRefreshToken.isBlank()) {
            this.refreshToken = newRefreshToken;
        }
        this.status = CalendarConnectionStatus.ACTIVE;
        this.connectionVersion = UUID.randomUUID().toString();
        this.writeGranted = granted;
        if (!granted) this.autoRegisterEnabled = false;
        this.syncLeaseUntil = null;
        this.exportLeaseUntil = null;
        this.calendarCreationStarted = false;
    }

    public void beginSync(Instant now) {
        this.lastSyncAttemptAt = now;
        this.syncLeaseUntil = now.plusSeconds(30);
    }

    public void releaseSync() { this.syncLeaseUntil = null; }
    public void setSummary(Map<String, Object> summary) { this.latestSummary = summary; }
    public void setAutoRegisterEnabled(boolean enabled) { this.autoRegisterEnabled = enabled; }
    public void setAppCalendarId(String calendarId) {
        this.appCalendarId = calendarId;
        this.calendarCreationStarted = false;
    }
    public void beginCalendarCreation() { this.calendarCreationStarted = true; }
    public void setExportLeaseUntil(Instant until) { this.exportLeaseUntil = until; }

    public void markSynced(LocalDateTime syncedAt) {
        this.lastSyncedAt = syncedAt;
        this.status = CalendarConnectionStatus.ACTIVE;
    }

    public void markError() {
        this.status = CalendarConnectionStatus.ERROR;
    }

    public void markRevoked() {
        this.status = CalendarConnectionStatus.REVOKED;
    }
}
