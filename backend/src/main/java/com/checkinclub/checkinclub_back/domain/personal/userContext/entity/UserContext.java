package com.checkinclub.checkinclub_back.domain.personal.userContext.entity;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.HashMap;
import java.util.Map;

@Entity
@Table(name = "user_contexts")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserContext extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "context_id")
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    // ── 기본 생활 정보 ──
    @Column(name = "lifestyle", length = 20)
    private String lifestyle;          // OFFICE_WORKER / STUDENT / FREELANCER / OTHER

    @Column(name = "available_time", length = 20)
    private String availableTime;      // UNDER_30M / UNDER_1H / OVER_1H

    @Column(name = "hard_time", length = 20)
    private String hardTime;           // MORNING / LUNCH / EVENING / WEEKEND

    // ── 목표 관련 정보 ──
    @Column(name = "experience_level", length = 20)
    private String experienceLevel;    // BEGINNER / SOMETIMES / REGULAR

    @Column(name = "past_attempt", length = 20)
    private String pastAttempt;        // NONE / FAILED / SUCCEEDED

    @Column(name = "motivation", length = 50)
    private String motivation;         // 동기 부여 유형: HEALTH / CAREER / HABIT / STUDY / OTHER

    // ── 자유 입력 ──
    @Column(name = "extra_note", columnDefinition = "TEXT")
    private String extraNote;          // 추가 상황 자유 입력

    // ── AI 설계에 활용되는 추가 데이터 ──
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "ai_context_data", columnDefinition = "jsonb")
    @Builder.Default
    private Map<String, Object> aiContextData = new HashMap<>();
    // 예: 실패 패턴, 선호 시간대, 이전 설계 요약 등

    @Column(name = "version")
    @Builder.Default
    private Integer version = 1;       //  <- 설문 업데이트 횟수

    // ── AI 프롬프트용 요약 생성 ──
    /** 설문 답을 사람이 읽는 말로. 자유 입력(extraNote)은 넣지 않는다 */
    public java.util.List<String> toStatedFacts() {
        java.util.List<String> facts = new java.util.ArrayList<>();
        if (lifestyle != null) facts.add(translateLifestyle());
        if (availableTime != null) facts.add("하루 " + translateAvailableTime());
        if (hardTime != null) facts.add("힘든 시간대 " + translateHardTime());
        if (experienceLevel != null) facts.add("경험 " + translateExperience());
        if (pastAttempt != null) facts.add("과거 시도 " + translatePastAttempt());
        return facts;
    }

    public String toPromptSummary() {
        StringBuilder sb = new StringBuilder();
        sb.append("사용자 상황:\n");

        if (lifestyle != null) {
            sb.append("- 직업: ").append(translateLifestyle()).append("\n");
        }
        if (availableTime != null) {
            sb.append("- 하루 가용 시간: ").append(translateAvailableTime()).append("\n");
        }
        if (hardTime != null) {
            sb.append("- 힘든 시간대: ").append(translateHardTime()).append("\n");
        }
        if (experienceLevel != null) {
            sb.append("- 운동/습관 경험: ").append(translateExperience()).append("\n");
        }
        if (pastAttempt != null) {
            sb.append("- 과거 시도: ").append(translatePastAttempt()).append("\n");
        }
        if (extraNote != null && !extraNote.isBlank()) {
            sb.append("- 추가 사항: ").append(extraNote).append("\n");
        }

        return sb.toString();
    }

    private String translateLifestyle() {
        return switch (lifestyle) {
            case "OFFICE_WORKER" -> "직장인";
            case "STUDENT" -> "학생";
            case "FREELANCER" -> "자유직";
            default -> "기타";
        };
    }

    private String translateAvailableTime() {
        return switch (availableTime) {
            case "UNDER_30M" -> "30분 미만";
            case "UNDER_1H" -> "30분~1시간";
            case "OVER_1H" -> "1시간 이상";
            default -> "미정";
        };
    }

    private String translateHardTime() {
        return switch (hardTime) {
            case "MORNING" -> "아침";
            case "LUNCH" -> "점심";
            case "EVENING" -> "저녁";
            case "WEEKEND" -> "주말";
            default -> "미정";
        };
    }

    private String translateExperience() {
        return switch (experienceLevel) {
            case "BEGINNER" -> "초보";
            case "SOMETIMES" -> "가끔";
            case "REGULAR" -> "규칙적";
            default -> "미정";
        };
    }

    private String translatePastAttempt() {
        return switch (pastAttempt) {
            case "NONE" -> "없음";
            case "FAILED" -> "시도했지만 실패";
            case "SUCCEEDED" -> "성공한 적 있음";
            default -> "미정";
        };
    }
}