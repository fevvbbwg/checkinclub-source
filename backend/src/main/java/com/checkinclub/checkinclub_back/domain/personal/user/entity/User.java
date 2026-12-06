package com.checkinclub.checkinclub_back.domain.personal.user.entity;

import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Table(name = "users")
public class User extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_id")
    private Long id;

    @Column(nullable = false, unique = true, length = 50)
    private String username;

    @Column(nullable = false, unique = true, length = 100)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(name = "profile_image_url", length = 500)
    private String profileImageUrl;

    @Column(nullable = false)
    private String role;

    @Column(nullable = false)
    private String status;

    @Column(nullable = false)
    private String nickname;

    @Column(name = "exp", nullable = false)
    @Builder.Default
    private Integer exp = 0;

    @Column(name = "pt", nullable = false, columnDefinition = "integer default 0")
    @Builder.Default
    private Integer pt = 0;

    @Column(name = "streak_protection_count", nullable = false, columnDefinition = "integer default 0")
    @Builder.Default
    private Integer streakProtectionCount = 0;

    @Column(name = "vehicle_level", nullable = false)
    @Builder.Default
    private Integer vehicleLevel = 1;

    // 🚀 요구사항 명세서 기본값 반영
    @Column(name = "vehicle_name", length = 50, nullable = false)
    @Builder.Default
    private String vehicleName = "낡은 장난감 카트";

    // 코칭 스타일 WARM / FIRM / DATA. 비어 있으면 WARM
    @Column(name = "coach_style", length = 20)
    private String coachStyle;

    // AI 학습 동의. 서비스 이용 동의와 따로 받고, 기본은 동의 안 함
    @Column(name = "ai_training_consent", nullable = false)
    @Builder.Default
    private Boolean aiTrainingConsent = false;

    @Column(name = "ai_training_consented_at")
    private java.time.LocalDateTime aiTrainingConsentedAt;

    // 대화에서 배우기. 끄면 대화에서 사실을 뽑지 않는다
    @Column(name = "chat_learning", nullable = false)
    @Builder.Default
    private Boolean chatLearning = true;

    /** 차량 꾸미기 색. null 이면 레벨의 기본 색 */
    @Column(name = "vehicle_color", length = 16)
    private String vehicleColor;

    @Column(name = "total", nullable = false)
    @Builder.Default
    private Long totalDistance = 0L;

    @Column(name = "energy", nullable = false)
    @Builder.Default
    private Integer energy = 100;

    @Column(length = 20)
    private String phone;

    @Column(name = "current_streak", nullable = false)
    @Builder.Default
    private Integer currentStreak = 0;

    @Column(name = "longest_streak", nullable = false)
    @Builder.Default
    private Integer longestStreak = 0;

    @Column(name = "consecutive_failures", nullable = false)
    @Builder.Default
    private Integer consecutiveFailures = 0;

    @Column(name = "recovery_mode", nullable = false)
    @Builder.Default
    private Boolean recoveryMode = false;

    @Column(name = "last_ai_intervention_at")
    private LocalDateTime lastAiInterventionAt;

    @Column(name = "ai_analysis_score", precision = 3, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal aiAnalysisScore = BigDecimal.valueOf(1.00);

    @Column(name = "morning_briefing_time", nullable = false)
    @Builder.Default
    private LocalTime morningBriefingTime = LocalTime.of(9, 0);

    @Column(name = "push_token", length = 200)
    private String pushToken;

    /** 예약 체크인 알림 (모닝 · 내 시간대 · 정오 · 피트인) */
    @Column(name = "notify_checkin", nullable = false)
    @Builder.Default
    private boolean notifyCheckin = true;

    /** 리포트 알림 (주간 리포트 도착 · 목요일 중간 점검 · 완주 리포트) */
    @Column(name = "notify_report", nullable = false)
    @Builder.Default
    private boolean notifyReport = true;

    // --- 비즈니스 로직 ---

    public void updatePushToken(String pushToken) {
        this.pushToken = pushToken;
    }

    public void addExp(int amount) {
        this.exp += amount;
    }

    public void addPt(int amount) {
        this.pt += amount;
    }

    public void addStreakProtectionCount(int amount) {
        this.streakProtectionCount += amount;
    }

    public void updateVehicleInfo(int level, String name) {
        this.vehicleLevel = level;
        this.vehicleName = name;
    }

    public void completeRace(Long distance) {
        this.currentStreak++;
        if (this.currentStreak > this.longestStreak) {
            this.longestStreak = this.currentStreak;
        }
        this.consecutiveFailures = 0;
        this.totalDistance += distance;
        this.energy = Math.min(100, this.energy + 20);
    }

    public void failRace() {
        this.currentStreak = 0;
        this.consecutiveFailures++;
        this.energy = Math.max(0, this.energy - 10);
    }

    public boolean needsAIIntervention() {
        return this.consecutiveFailures >= 3;
    }
}