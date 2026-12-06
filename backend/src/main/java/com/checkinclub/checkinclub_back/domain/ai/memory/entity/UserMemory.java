package com.checkinclub.checkinclub_back.domain.ai.memory.entity;

import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryKind;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemorySource;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryVerdict;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryStatus;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Map;

/** 사용자에 대해 알아낸 사실 한 줄 */
@Entity
@Table(name = "user_memory")
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
public class UserMemory extends BaseEntity {

    /** 답변에 쓸 수 있는 최소 신뢰도 */
    public static final double ACTIVE_THRESHOLD = 0.5;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "memory_id")
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    // 비어 있으면 사용자 전체에 대한 사실
    @Column(name = "goal_id")
    private Long goalId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private MemoryKind kind;

    @Column(name = "fact_key", length = 60)
    private String factKey;

    @Column(nullable = false, length = 300)
    private String statement;

    @Column(nullable = false)
    private double confidence;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private MemorySource source;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Map<String, Object> evidence;

    @Column(name = "last_seen", nullable = false)
    private LocalDate lastSeen;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MemoryStatus status;

    @Builder.Default
    @Column(nullable = false)
    private boolean pinned = false;

    @Column(name = "superseded_by")
    private Long supersededBy;

    // 이 날까지만 쓴다. 비어 있으면 계속
    @Column(name = "valid_until")
    private LocalDate validUntil;

    @Enumerated(EnumType.STRING)
    @Column(name = "user_verdict", length = 20)
    private MemoryVerdict userVerdict;

    @Column(name = "verdict_at")
    private LocalDateTime verdictAt;

    /** 사용자가 맞다고 한 사실은 규칙이 다시 계산해도 이만큼 더 믿는다 */
    public static final double CONFIRM_BONUS = 0.1;
    public static final double MAX_CONFIDENCE = 0.95;
    /** 대화에서 들은 것을 사용자가 맞다고 했을 때의 신뢰도 */
    public static final double CONFIRMED_LEARNED = 0.8;

    /** 규칙으로 다시 관측했을 때 내용과 신뢰도를 갱신한다 */
    public void observe(String statement, double confidence, Map<String, Object> evidence, LocalDate seenOn) {
        this.statement = statement;
        this.confidence = userVerdict == MemoryVerdict.CONFIRMED
                ? Math.min(MAX_CONFIDENCE, Math.round((confidence + CONFIRM_BONUS) * 100) / 100.0)
                : confidence;
        this.evidence = evidence;
        this.lastSeen = seenOn;
        this.status = statusFor(this.confidence);
    }

    /** 이미 맞다고 한 사실을 다시 눌러도 신뢰도는 한 번만 올린다 */
    public void confirm(LocalDateTime at) {
        if (userVerdict == MemoryVerdict.CONFIRMED) return;
        this.userVerdict = MemoryVerdict.CONFIRMED;
        this.verdictAt = at;
        this.confidence = Math.min(MAX_CONFIDENCE, Math.round((confidence + CONFIRM_BONUS) * 100) / 100.0);
        if (source == MemorySource.AI_EXTRACT) {
            // 대화에서 들은 것은 규칙이 다시 계산하지 않으므로, 사용자가 맞다고 하면 바로 쓴다
            this.confidence = Math.max(this.confidence, CONFIRMED_LEARNED);
            this.lastSeen = at.toLocalDate();
            this.status = MemoryStatus.ACTIVE;
        } else if (status == MemoryStatus.CANDIDATE) {
            this.status = statusFor(this.confidence);
        }
    }

    /** 대화에서 같은 말을 다시 들었다 */
    public void reinforce(double step, double max, LocalDate seenOn, LocalDate validUntil, Map<String, Object> evidence) {
        if (status == MemoryStatus.DISCARDED) return;
        this.confidence = Math.min(max, Math.round((confidence + step) * 100) / 100.0);
        this.lastSeen = seenOn;
        this.evidence = evidence;
        // 기간이 있는 일을 다시 말하면 그만큼 더 기억한다. 계속 기억하던 것은 그대로 둔다
        if (this.validUntil != null && validUntil != null && validUntil.isAfter(this.validUntil)) {
            this.validUntil = validUntil;
        }
        this.status = statusFor(this.confidence);
    }

    /** 사용자가 정반대로 말해 새 사실로 바뀌었다. 이력은 남긴다 */
    public void supersede(Long newMemoryId) {
        this.supersededBy = newMemoryId;
        this.status = MemoryStatus.DISCARDED;
    }

    /** 달라요 · 지우기. 이력으로만 남기고 답변에는 다시 쓰지 않는다 */
    public void reject(LocalDateTime at) {
        this.userVerdict = MemoryVerdict.REJECTED;
        this.verdictAt = at;
        this.status = MemoryStatus.DISCARDED;
    }

    public boolean isUsableOn(LocalDate date) {
        return status == MemoryStatus.ACTIVE && (validUntil == null || !validUntil.isBefore(date));
    }

    public void weaken() {
        if (status == MemoryStatus.ACTIVE || status == MemoryStatus.CANDIDATE) {
            status = MemoryStatus.WEAK;
        }
    }

    /** 사용자가 고정했거나 지운 사실은 규칙 집계가 건드리지 않는다 */
    public boolean isUserControlled() {
        return pinned || status == MemoryStatus.DISCARDED;
    }

    public static MemoryStatus statusFor(double confidence) {
        return confidence >= ACTIVE_THRESHOLD ? MemoryStatus.ACTIVE : MemoryStatus.CANDIDATE;
    }
}
