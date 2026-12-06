package com.checkinclub.checkinclub_back.domain.ai.memory.event;

import com.checkinclub.checkinclub_back.domain.ai.memory.learn.ChatFactLearner;
import com.checkinclub.checkinclub_back.domain.ai.memory.service.MemoryRefreshService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** 체크인이 커밋된 뒤 뒤에서 사실을 다시 계산한다. 실패해도 체크인에는 영향이 없다 */
@Component
@RequiredArgsConstructor
@Slf4j
public class MemorySignalListener {

    private final MemoryRefreshService refreshService;
    private final ChatFactLearner chatFactLearner;

    @Async("aiAnalysisExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onCheckIn(CheckInCompletedEvent event) {
        try {
            refreshService.refreshRuleFacts(event.userId());
        } catch (Exception e) {
            log.warn("체크인 후 사실 갱신 실패 userId={} | {}", event.userId(), e.getMessage());
        }
    }

    /** 대화가 커밋된 뒤 뒤에서 사실을 뽑는다. 답변 속도와 상관없다 */
    @Async("aiAnalysisExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onChat(ChatMessageSentEvent event) {
        try {
            chatFactLearner.learn(event.userId(), event.messageId(), event.text());
        } catch (Exception e) {
            log.warn("대화 사실 뽑기 실패 userId={} | {}", event.userId(), e.getMessage());
        }
    }
}
