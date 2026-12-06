package com.checkinclub.checkinclub_back.infra.ai.client;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * 외부 모델 호출 순서를 정한다. 티그리스를 먼저 쓰고, 키가 없거나 실패하면 Groq으로 넘어간다.
 * Groq까지 실패하면 예외를 던지고, 로컬 Ollama 폴백은 호출하는 쪽이 맡는다.
 */
@Component
@Slf4j
@RequiredArgsConstructor
public class CloudLlmClient {

    private final TigrisClient tigrisClient;
    private final GroqClient groqClient;

    public String chat(String prompt, double temperature) throws Exception {
        if (tigrisClient.isConfigured()) {
            try {
                return tigrisClient.chat(prompt, temperature);
            } catch (Exception e) {
                log.warn("티그리스 호출 실패, Groq으로 폴백합니다: {}", e.getMessage());
            }
        }
        return groqClient.chat(prompt, temperature);
    }

    public String chatJson(String prompt, double temperature) throws Exception {
        if (tigrisClient.isConfigured()) {
            try {
                return tigrisClient.chatJson(prompt, temperature);
            } catch (Exception e) {
                log.warn("티그리스 JSON 호출 실패, Groq으로 폴백합니다: {}", e.getMessage());
            }
        }
        return groqClient.chatJson(prompt, temperature);
    }
}
