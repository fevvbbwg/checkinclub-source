package com.checkinclub.checkinclub_back.domain.ai.eventlog.entity;

import com.checkinclub.checkinclub_back.domain.ai.brain.BrainPurpose;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.enums.AiOutcome;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.List;

/** AI 호출 한 번의 기록 */
@Entity
@Table(name = "ai_event_log")
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
public class AiEventLog extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "event_id")
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private BrainPurpose purpose;

    @Column(name = "prompt_version", nullable = false, length = 40)
    private String promptVersion;

    @Column(name = "input_text", columnDefinition = "TEXT")
    private String inputText;

    // AI 에 넘긴 근거 문장들
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "context_lines", columnDefinition = "jsonb")
    private List<String> contextLines;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "used_memory_ids", columnDefinition = "jsonb")
    private List<Long> usedMemoryIds;

    @Column(name = "output_text", columnDefinition = "TEXT")
    private String outputText;

    @Column(name = "latency_ms")
    private Integer latencyMs;

    // 이 호출로 생긴 것 (예: AI_CHAT_MESSAGE + 메시지 id)
    @Column(name = "related_type", length = 30)
    private String relatedType;

    @Column(name = "related_id")
    private Long relatedId;

    // 기록한 시점의 학습 동의. 동의를 거두면 false 로 내린다
    @Column(name = "training_consent", nullable = false)
    private boolean trainingConsent;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private AiOutcome outcome;

    @Column(name = "outcome_at")
    private LocalDateTime outcomeAt;

    public void linkOutcome(AiOutcome outcome, LocalDateTime at) {
        this.outcome = outcome;
        this.outcomeAt = at;
    }
}
