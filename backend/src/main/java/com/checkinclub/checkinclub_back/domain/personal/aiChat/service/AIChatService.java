package com.checkinclub.checkinclub_back.domain.personal.aiChat.service;
import com.fasterxml.jackson.core.type.TypeReference;

import com.checkinclub.checkinclub_back.domain.ai.brain.BrainFacade;
import com.checkinclub.checkinclub_back.domain.ai.brain.BrainPurpose;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.service.AiEventLogService;
import com.checkinclub.checkinclub_back.domain.ai.memory.event.ChatMessageSentEvent;
import com.checkinclub.checkinclub_back.domain.personal.aiChat.dto.AIChatResponse;
import com.checkinclub.checkinclub_back.domain.personal.aiChat.dto.ChatEvidenceDto;
import com.checkinclub.checkinclub_back.domain.personal.aiChat.dto.AIChatSessionResponse;
import com.checkinclub.checkinclub_back.domain.personal.aiChat.dto.ChatMessageDto;
import com.checkinclub.checkinclub_back.domain.personal.aiChat.entity.AIChatMessage;
import com.checkinclub.checkinclub_back.domain.personal.aiChat.entity.AIChatSession;
import com.checkinclub.checkinclub_back.domain.personal.aiChat.repository.AIChatMessageRepository;
import com.checkinclub.checkinclub_back.domain.personal.aiChat.repository.AIChatSessionRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.infra.ai.service.AiService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AIChatService {

    private final UserRepository userRepository;
    private final AIChatSessionRepository sessionRepository;
    private final AIChatMessageRepository messageRepository;
    private final AIChatContextService contextService;
    private final BrainFacade brainFacade;
    private final AiEventLogService eventLogService;
    private final AIChatPromptService promptService;
    private final AiService aiService;
    private final ApplicationEventPublisher eventPublisher;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Transactional
    public AIChatSessionResponse getOrCreateSession(Long userId) {
        AIChatSession session = sessionRepository
                .findTopByUserIdAndActiveTrueOrderByCreatedAtDesc(userId)
                .orElseGet(() -> {
                    User user = userRepository.findById(userId)
                            .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없어요"));

                    AIChatSession newSession = AIChatSession.builder()
                            .user(user)
                            .title("AI 감독관 상담")
                            .active(true)
                            .createdAt(LocalDateTime.now())
                            .updatedAt(LocalDateTime.now())
                            .build();

                    return sessionRepository.save(newSession);
                });

        List<AIChatMessage> messages = messageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId());

        if (messages.isEmpty()) {
            AIChatMessage welcome = AIChatMessage.builder()
                    .session(session)
                    .role("AI")
                    .content("안녕하세요, 레이서님! 오늘 어떤 도움이 필요하신가요?")
                    .quickRepliesJson("[\"목표를 조정하고 싶어요\",\"주간 분석표를 보여 주세요\",\"격려가 필요해요\"]")
                    .createdAt(LocalDateTime.now())
                    .build();

            messageRepository.save(welcome);
            messages = List.of(welcome);
        }

        List<ChatMessageDto> messageDtos = messages.stream()
                .map(msg -> ChatMessageDto.builder()
                        .id(msg.getId())
                        .role(msg.getRole().equalsIgnoreCase("AI") ? "ai" : "user")
                        .content(msg.getContent())
                        .quickReplies(parseQuickReplies(msg.getQuickRepliesJson()))
                        .createdAt(msg.getCreatedAt())
                        .build())
                .toList();

        return AIChatSessionResponse.builder()
                .sessionId(session.getId())
                .messages(messageDtos)
                .build();
    }

    @Transactional
    public AIChatResponse sendMessage(Long userId, Long sessionId, String message) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없어요"));

        AIChatSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new RuntimeException("채팅 세션을 찾을 수 없어요"));

        AIChatMessage userMsg = AIChatMessage.builder()
                .session(session)
                .role("USER")
                .content(message)
                .createdAt(LocalDateTime.now())
                .build();
        messageRepository.save(userMsg);
        eventPublisher.publishEvent(new ChatMessageSentEvent(userId, userMsg.getId(), message));

        ContextBundle context = brainFacade.recall(BrainPurpose.CHAT, userId, message);
        List<Goal> goals = contextService.getActiveGoals(userId);

        List<AIChatMessage> recent = new ArrayList<>(
                messageRepository.findTop10BySessionIdOrderByCreatedAtDescIdDesc(sessionId));
        Collections.reverse(recent);
        List<String> recentMessages = recent.stream()
                .map(m -> m.getRole() + ": " + m.getContent())
                .toList();

        String prompt = promptService.buildChatPrompt(
                user, message, context, brainFacade.styleOf(userId), goals, recentMessages
        );

        long startedAt = System.currentTimeMillis();
        String aiRaw = aiService.callAi(prompt);
        long latencyMs = System.currentTimeMillis() - startedAt;

        String aiText = aiRaw;
        List<String> quickReplies = new ArrayList<>();

        if (aiRaw.contains("QUICK_REPLIES:")) {
            String[] split = aiRaw.split("QUICK_REPLIES:");
            aiText = split[0].trim();

            if (split.length > 1) {
                String replyPart = split[1].trim();
                String[] parts = replyPart.split("\\|");
                for (String part : parts) {
                    if (!part.trim().isEmpty()) {
                        quickReplies.add(part.trim());
                    }
                }
            }
        }

        String quickRepliesJson = "[]";
        try {
            quickRepliesJson = objectMapper.writeValueAsString(quickReplies);
        } catch (Exception ignored) {
        }

        AIChatMessage aiMsg = AIChatMessage.builder()
                .session(session)
                .role("AI")
                .content(aiText)
                .quickRepliesJson(quickRepliesJson)
                .createdAt(LocalDateTime.now())
                .build();
        messageRepository.save(aiMsg);

        session.setUpdatedAt(LocalDateTime.now());

        Long eventId = eventLogService.record(new AiEventLogService.AiCall(
                BrainPurpose.CHAT, userId, AIChatPromptService.PROMPT_VERSION, message, context, aiText, latencyMs,
                "AI_CHAT_MESSAGE", aiMsg.getId()));

        return AIChatResponse.builder()
                .sessionId(sessionId)
                .userMessage(ChatMessageDto.builder()
                        .id(userMsg.getId())
                        .role("user")
                        .content(userMsg.getContent())
                        .createdAt(userMsg.getCreatedAt())
                        .build())
                .aiMessage(ChatMessageDto.builder()
                        .id(aiMsg.getId())
                        .role("ai")
                        .content(aiMsg.getContent())
                        .quickReplies(quickReplies)
                        .createdAt(aiMsg.getCreatedAt())
                        .build())
                .evidence(context.lines().stream().map(ChatEvidenceDto::from).toList())
                .eventId(eventId)
                .build();
    }
    private List<String> parseQuickReplies(String quickRepliesJson) {
        try {
            if (quickRepliesJson == null || quickRepliesJson.isBlank()) {
                return List.of();
            }
            return objectMapper.readValue(quickRepliesJson, new TypeReference<List<String>>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}