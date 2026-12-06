package com.checkinclub.checkinclub_back.domain.port;

import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;

import java.util.List;

/**
 * 도메인이 바라보는 LLM 호출 창구.
 *
 * 구현체가 티그리스인지 Groq 인지 로컬 Ollama 인지, 어떤 순서로 쓰는지는 infra 쪽 사정이고
 * 도메인은 알지 않는다. 모델을 갈아끼워도 이 인터페이스가 그대로면 도메인 코드는 손대지 않는다.
 *
 * 구현: infra/ollama/OllamaAIService (티그리스 → Groq → 로컬 폴백)
 *
 * 반환값은 전부 모델이 뱉은 원문 문자열이다. JSON 정리와 검증은 부르는 쪽 책임이다.
 */
public interface LlmPort {

    /** JSON 모드 호출. 프롬프트를 직접 만들어 쓰는 경우 */
    String callAiJson(String prompt);

    /** 목표 유형 판정 */
    String analyzeGoalType(String userGoal, String userContext);

    /** 목표 정형화 — 목표지표 · 단위 · 목표값 · 현재값 · 기한 */
    String validateAndRefineGoal(String userGoal, String userContext, String startDate, String targetDate);

    /** 행동을 실행형 / 측정형으로 분류 */
    String classifyActions(String goalTitle, String titlesJoined, String userContext);

    /** 행동 설계 */
    String generateActions(String goalTitle, String goalType, String typeDataJson, String userContext);

    /** 코스 후보 3세트 생성 */
    String generateMultipleActionSets(String goalTitle, String goalType, String typeDataJson, String userContext);

    /** 설계 직후 추가 설문 문항 생성 */
    String generateAdditionalSurvey(
            String goalTitle,
            String lifestyle,
            String availableTime,
            String hardTime,
            String experienceLevel,
            String pastAttempt,
            String extraNote
    );

    /** 사용자 패턴 분석 */
    String analyzeUserPattern(String userContext);

    /** 연속 실패 분석 후 행동 재설계 */
    String analyzeAndRedesignActions(
            String username,
            int consecutiveFailures,
            List<String> goalTitles,
            List<String> failingActionTitles,
            int energy,
            String contextSummary,
            String previousDesignSummary
    );

    /** 감독관 추천 생성. context 는 두뇌가 고른 근거 블록 */
    String generateRecommendations(Goal goal, String mode, Long taskId, String reason, String context);

    /** 레이스 종료 리포트 */
    String generateRaceReport(
            String goalTitle,
            String goalType,
            String startDate,
            String targetDate,
            int totalDays,
            double finalCompletionRate,
            int successfulCheckins,
            int totalCheckins,
            int longestStreak,
            int aiRedesignCount,
            List<String> failureSummaries
    );
}
