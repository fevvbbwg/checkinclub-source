package com.checkinclub.checkinclub_back.domain.ai.coach.briefing;

import com.checkinclub.checkinclub_back.global.common.BaseEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.util.Map;

/** 저장된 오늘의 브리핑. 쓰기는 BriefingRepository.upsert 로만 한다 */
@Entity
@Table(name = "daily_briefings")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DailyBriefing extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "briefing_id")
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "briefing_date", nullable = false)
    private LocalDate date;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    private Map<String, Object> content;

    @Column(columnDefinition = "TEXT")
    private String advice;

    @Column(name = "ai_generated", nullable = false)
    private boolean aiGenerated;

    @Column(name = "plan_key", nullable = false, length = 200)
    private String planKey;
}
