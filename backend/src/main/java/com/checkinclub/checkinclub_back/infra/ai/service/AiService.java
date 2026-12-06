package com.checkinclub.checkinclub_back.infra.ai.service;

import com.checkinclub.checkinclub_back.infra.ai.client.CloudLlmClient;
import com.checkinclub.checkinclub_back.infra.ollama.OllamaAIService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 대화형 응답(감독관 채팅, 격려 메시지)용 AI 서비스. 외부 모델(티그리스, Groq)을 쓰고
 * 실패하면 로컬 Ollama로 폴백한다.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class AiService {

    private static final double DEFAULT_TEMPERATURE = 0.75;

    private final CloudLlmClient cloudLlmClient;
    private final OllamaAIService ollamaAIService;

    public String callAi(String prompt) {
        return callAi(prompt, DEFAULT_TEMPERATURE);
    }

    public String callAi(String prompt, double temperature) {
        try {
            return cloudLlmClient.chat(prompt, temperature);
        } catch (Exception e) {
            log.warn("외부 모델 호출 실패, 로컬 모델로 폴백합니다: {}", e.getMessage());
            return ollamaAIService.callAi(prompt);
        }
    }
}
