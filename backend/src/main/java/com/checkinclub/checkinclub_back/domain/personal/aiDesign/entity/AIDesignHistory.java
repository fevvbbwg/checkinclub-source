package com.checkinclub.checkinclub_back.domain.personal.aiDesign.entity;

import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.Map;
import java.util.HashMap;

@Entity
@Table(name = "ai_design_histories", indexes = {
        @Index(name = "idx_design_user", columnList = "user_id"),
        @Index(name = "idx_design_goal", columnList = "goal_id"),
})
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class AIDesignHistory extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "history_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "goal_id", nullable = false)
    private Goal goal;

    // ── 설계 버전 ──
    @Column(name = "version", nullable = false)
    @Builder.Default
    private Integer version = 1;       // 몇 번째 설계인지

    // ── 설계 유형 ──
    @Column(name = "design_type", length = 20)
    @Builder.Default
    private String designType = "INITIAL";
    // INITIAL: 최초 설계
    // REDESIGN: 실패 후 재설계
    // UPGRADE: 결과 정체로 업그레이드

    // ── 설계 당시 컨텍스트 스냅샷 ──
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "context_snapshot", columnDefinition = "jsonb")
    @Builder.Default
    private Map<String, Object> contextSnapshot = new HashMap<>();
    // 설계 당시 사용자 상황 저장
    // (나중에 컨텍스트가 바뀌어도 당시 설계 근거 추적 가능)

    // ── AI 출력 결과 ──
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "ai_output", columnDefinition = "jsonb")
    @Builder.Default
    private Map<String, Object> aiOutput = new HashMap<>();
    // AI가 생성한 액션 목록 저장

    // ── 설계 이유 ──
    @Column(name = "design_reason", columnDefinition = "TEXT")
    private String designReason;
    // 왜 이렇게 설계했는지
    // 예: "야근 패턴 감지 → 저녁 → 점심으로 변경"

    // ── 실패 원인 (재설계 시) ──
    @Column(name = "failure_summary", columnDefinition = "TEXT")
    private String failureSummary;
    // 재설계 트리거가 된 실패 패턴 요약

    // ── 개입 시점 목표 달성률 ──
    @Column(name = "completion_rate_at_time")
    @Builder.Default
    private Integer completionRateAtTime = 0;
    // 이 설계가 실행된 시점의 목표 달성률 (%) — 트랙 위 마커 위치에 사용

    // ── 설계 결과 평가 ──
    @Column(name = "was_effective")
    private Boolean wasEffective;
    // 이 설계가 효과적이었는지 (다음 설계 시 평가)

    @Column(name = "effectiveness_rate")
    private Integer effectivenessRate;
    // 이 설계 기간의 평균 달성률 (%)
}