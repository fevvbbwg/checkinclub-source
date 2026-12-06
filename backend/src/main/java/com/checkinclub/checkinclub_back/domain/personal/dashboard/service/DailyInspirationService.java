package com.checkinclub.checkinclub_back.domain.personal.dashboard.service;

import com.checkinclub.checkinclub_back.domain.personal.dashboard.dto.DailyInspirationResponse;
import com.checkinclub.checkinclub_back.domain.personal.dashboard.entity.DailyInspiration;
import com.checkinclub.checkinclub_back.domain.personal.dashboard.repository.DailyInspirationRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.infra.ai.service.AiService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.reactive.function.client.WebClient;

import java.time.Duration; // ⭐ 타임아웃을 위해 추가
import java.time.LocalDate;
import java.util.Optional;

@Service
@Slf4j
@RequiredArgsConstructor
public class DailyInspirationService {

    private final DailyInspirationRepository inspirationRepository;
    private final AiService aiService;
    private final WebClient webClient = WebClient.create();
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Transactional
    public DailyInspirationResponse getTodayInspiration(User user, int weekSuccessRate) {
        LocalDate today = LocalDate.now();

        // 1. 먼저 조회를 시도 (Desc 정렬로 가장 최신 것 하나만)
        Optional<DailyInspiration> existing = inspirationRepository.findTopByUserIdAndTargetDateOrderByCreatedAtDesc(user.getId(), today);

        if (existing.isPresent()) {
            return convertToResponse(existing.get());
        }

        // 2. 데이터가 없는 경우 새로 생성 로직 시작 (외부 API 실패 시 사용할 기본값)
        String quote = "Success is not final, failure is not fatal: it is the courage to continue that counts.";
        String author = "Winston Churchill";

        try {
            // ⭐ 타임아웃 3초 설정: 3초 안에 응답 없으면 바로 에러 내고 기본 명언으로 넘어가게 함
            String response = webClient.get()
                    .uri("https://zenquotes.io/api/today")
                    .retrieve()
                    .bodyToMono(String.class)
                    .block(Duration.ofSeconds(3));

            JsonNode root = objectMapper.readTree(response);
            if (root != null && root.isArray() && !root.isEmpty()) {
                quote = root.get(0).path("q").asText();
                author = root.get(0).path("a").asText();
            }
        } catch (Exception e) {
            // 외부 API 지연/장애는 치명적이지 않으므로 warn 레벨로 간단히 메시지만 로그에 남김
            log.warn("ZenQuotes 명언을 가져오는데 실패했습니다. 기본 명언을 사용합니다. 원인: {}", e.getMessage());
        }

        int streak = user.getCurrentStreak() != null ? user.getCurrentStreak() : 0;
        String aiAdvice;
        try {
            aiAdvice = aiService.callAi(
                    buildAdvicePrompt(quote, author, user.getNickname(), streak, weekSuccessRate)
            );
        } catch (Exception e) {
            log.warn("오늘의 AI 한마디 생성 실패. 기본 문구를 사용합니다. userId={}: {}", user.getId(), e.getMessage());
            aiAdvice = "오늘의 첫걸음부터 시작해요. 작은 실천이 쌓이면 목표에 가까워집니다! 🏁";
        }
        if (aiAdvice == null || aiAdvice.isBlank()) {
            aiAdvice = "오늘의 첫걸음부터 시작해요. 작은 실천이 쌓이면 목표에 가까워집니다! 🏁";
        }
        if (aiAdvice.length() > 2000) {
            aiAdvice = aiAdvice.substring(0, 2000);
        }

        DailyInspiration newInspiration = DailyInspiration.builder()
                .user(user)
                .targetDate(today)
                .quote(quote)
                .author(author)
                .aiAdvice(aiAdvice)
                .build();

        try {
            // ⭐ 3. 저장 시도 (여기서 중복 키 에러 발생 가능성 차단)
            DailyInspiration savedInspiration = inspirationRepository.save(newInspiration);
            return convertToResponse(savedInspiration);
        } catch (DataIntegrityViolationException e) {
            // ⭐ 4. 만약 그 찰나의 순간에 다른 스레드가 먼저 저장했다면?
            // 에러를 뿜지 말고 다시 조회해서 반환!
            log.warn("중복된 명언 생성이 감지되어 기존 데이터를 반환합니다. UserID: {}", user.getId());
            return inspirationRepository.findTopByUserIdAndTargetDateOrderByCreatedAtDesc(user.getId(), today)
                    .map(this::convertToResponse)
                    .orElseGet(() -> convertToResponse(newInspiration)); // 최악의 경우 임시 객체 반환
        }
    }

    // 반복되는 빌더 패턴을 헬퍼 메서드로 분리 (가독성 향상)
    private DailyInspirationResponse convertToResponse(DailyInspiration ins) {
        return DailyInspirationResponse.builder()
                .quote(ins.getQuote())
                .author(ins.getAuthor())
                .aiAdvice(ins.getAiAdvice())
                .build();
    }

    private String buildAdvicePrompt(String quote, String author, String nickname, int streak, int successRate) {
        return String.format("""
                당신은 'CheckInClub'의 열정적인 레이싱 감독관입니다.
                **반드시 모든 응답을 한국어로만 작성하세요. 영어를 절대 사용하지 마세요.**

                [오늘의 명언]: "%s" (%s)
                [레이서 정보]: 닉네임 %s, 스트릭 %d일, 주간 달성률 %d%%

                요구사항:
                1. 명언의 의미를 레이서의 현재 상황과 연결하여 한국어로 격려하세요.
                2. "풀악셀", "체커기", "피트인" 같은 레이싱 용어를 섞어 아주 열정적인 톤으로 말하세요.
                3. 친근한 한국어 구어체(~해요, ~보세요)를 사용하고 이모지를 3개 이상 넣어주세요.
                4. **명언이 영어라도 설명과 격려 멘트는 무조건 100%% 한국어로만 응답하세요.**
                """, quote, author, nickname, streak, successRate);
    }
}
