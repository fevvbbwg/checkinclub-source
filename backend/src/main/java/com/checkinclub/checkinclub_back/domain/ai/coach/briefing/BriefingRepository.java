package com.checkinclub.checkinclub_back.domain.ai.coach.briefing;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface BriefingRepository extends JpaRepository<DailyBriefing, Long> {

    Optional<DailyBriefing> findByUserIdAndDate(Long userId, LocalDate date);

    List<DailyBriefing> findByUserIdAndDateBetweenOrderByDateDesc(Long userId, LocalDate from, LocalDate to);

    // 같은 날 두 요청이 겹쳐도 한 행만 남는다
    @Transactional
    @Modifying
    @Query(nativeQuery = true, value = """
            INSERT INTO daily_briefings (user_id, briefing_date, content, advice, ai_generated, plan_key, created_at, updated_at)
            VALUES (:userId, :date, CAST(:content AS jsonb), :advice, :aiGenerated, :planKey, NOW(), NOW())
            ON CONFLICT (user_id, briefing_date) DO UPDATE SET
                content = EXCLUDED.content,
                advice = EXCLUDED.advice,
                ai_generated = EXCLUDED.ai_generated,
                plan_key = EXCLUDED.plan_key,
                updated_at = NOW()
            """)
    void upsert(@Param("userId") Long userId, @Param("date") LocalDate date, @Param("content") String content,
                @Param("advice") String advice, @Param("aiGenerated") boolean aiGenerated, @Param("planKey") String planKey);
}
