package com.checkinclub.checkinclub_back.domain.personal.userContext.service;

import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.AdditionalSurveyQuestion;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.request.AdditionalSurveyRequest;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.response.AdditionalSurveyResponse;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarPromptFormatter;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarSyncService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.personal.userContext.dto.request.UserContextRequest;
import com.checkinclub.checkinclub_back.domain.personal.userContext.dto.response.UserContextResponse;
import com.checkinclub.checkinclub_back.domain.personal.userContext.entity.UserContext;
import com.checkinclub.checkinclub_back.domain.personal.userContext.repository.UserContextRepository;
import com.checkinclub.checkinclub_back.domain.port.LlmPort;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserContextService {

    private final UserContextRepository userContextRepository;
    private final UserRepository userRepository;
    private final LlmPort ollamaAIService;
    private final CalendarSyncService calendarSyncService;
    private final CalendarPromptFormatter calendarPromptFormatter;
    private final ObjectMapper objectMapper = new ObjectMapper();


    @Transactional
    public UserContextResponse saveOrUpdate(Long userId, UserContextRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없어요"));

        UserContext context = userContextRepository.findByUserId(userId)
                .map(existing -> {
                    existing.setLifestyle(request.getLifestyle());
                    existing.setAvailableTime(request.getAvailableTime());
                    existing.setHardTime(request.getHardTime());
                    existing.setExperienceLevel(request.getExperienceLevel());
                    existing.setPastAttempt(request.getPastAttempt());
                    existing.setMotivation(request.getMotivation());
                    existing.setExtraNote(request.getExtraNote());
                    existing.setVersion(existing.getVersion() + 1);
                    log.info("컨텍스트 업데이트 - userId: {}, version: {}", userId, existing.getVersion());
                    return existing;
                })
                .orElseGet(() -> {
                    log.info("컨텍스트 신규 생성 - userId: {}", userId);
                    return UserContext.builder()
                            .user(user)
                            .lifestyle(request.getLifestyle())
                            .availableTime(request.getAvailableTime())
                            .hardTime(request.getHardTime())
                            .experienceLevel(request.getExperienceLevel())
                            .pastAttempt(request.getPastAttempt())
                            .motivation(request.getMotivation())
                            .extraNote(request.getExtraNote())
                            .build();
                });

        return UserContextResponse.from(userContextRepository.save(context));
    }

    @Transactional(readOnly = true)
    public UserContextResponse getContext(Long userId) {
        UserContext context = userContextRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("설문 정보가 없어요. 먼저 설문을 완료해주세요."));
        return UserContextResponse.from(context);
    }

    public String getPromptSummary(Long userId) {
        try {
            calendarSyncService.refreshForPromptIfStale(userId);
        } catch (RuntimeException e) {
            log.warn("캘린더 최신화 확인 실패, 저장된 사용자 컨텍스트 사용 | userId={}", userId);
        }
        String survey = userContextRepository.findByUserId(userId)
                .map(UserContext::toPromptSummary)
                .orElse("사용자 상황 정보 없음. 현실적인 수준으로 설계해주세요.");
        return survey + calendarPromptFormatter.format(calendarSyncService.getPromptData(userId));
    }

    @Transactional
    public AdditionalSurveyResponse generateAdditionalSurvey(
            Long userId, AdditionalSurveyRequest request) {

        UserContextRequest contextRequest = new UserContextRequest();
        contextRequest.setLifestyle(request.getLifestyle());
        contextRequest.setAvailableTime(request.getAvailableTime());
        contextRequest.setHardTime(request.getHardTime());
        contextRequest.setExperienceLevel(request.getExperienceLevel());
        contextRequest.setPastAttempt(request.getPastAttempt());
        contextRequest.setExtraNote(request.getExtraNote());
        saveOrUpdate(userId, contextRequest);

        String aiRaw = ollamaAIService.generateAdditionalSurvey(
                request.getGoalTitle(),
                request.getLifestyle(),
                request.getAvailableTime(),
                request.getHardTime(),
                request.getExperienceLevel(),
                request.getPastAttempt(),
                request.getExtraNote()
        );

        try {
            String cleaned = aiRaw
                    .replaceAll("(?s)```json\\s*", "")
                    .replaceAll("```", "")
                    .trim();

            JsonNode root = objectMapper.readTree(cleaned);
            List<AdditionalSurveyQuestion> questions = new ArrayList<>();

            for (JsonNode q : root.path("questions")) {
                List<String> options = new ArrayList<>();
                for (JsonNode opt : q.path("options")) {
                    options.add(opt.asText());
                }
                boolean allowCustomInput = q.has("allowCustomInput")
                        ? q.path("allowCustomInput").asBoolean(true)
                        : true;
                questions.add(AdditionalSurveyQuestion.builder()
                        .id(q.path("id").asText())
                        .question(q.path("question").asText())
                        .options(options)
                        .allowCustomInput(allowCustomInput)
                        .build());
            }

            log.info("추가 설문 생성 완료 - userId: {}, 질문 수: {}", userId, questions.size());
            return AdditionalSurveyResponse.builder()
                    .questions(questions)
                    .build();

        } catch (Exception e) {
            log.warn("추가 설문 파싱 실패: {}", e.getMessage());

            return AdditionalSurveyResponse.builder()
                    .questions(List.of(
                            AdditionalSurveyQuestion.builder()
                                    .id("q1")
                                    .question("목표 달성을 위해 가장 중요한 것은?")
                                    .options(List.of("꾸준함", "강도", "시간 확보", "동기 부여"))
                                    .allowCustomInput(true)
                                    .build()
                    ))
                    .build();
        }
    }
}
