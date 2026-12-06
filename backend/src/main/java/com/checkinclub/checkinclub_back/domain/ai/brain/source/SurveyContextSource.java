package com.checkinclub.checkinclub_back.domain.ai.brain.source;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextLayer;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextSource;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextTopic;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.personal.userContext.entity.UserContext;
import com.checkinclub.checkinclub_back.domain.personal.userContext.repository.UserContextRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** ① 직접 말한 것 — 설문 답과 자유 메모 */
@Component
@RequiredArgsConstructor
public class SurveyContextSource implements ContextSource {

    static final int NOTE_MAX = 80;

    private final UserContextRepository userContextRepository;

    @Override
    @Transactional(readOnly = true)
    public List<EvidenceLine> collect(Long userId, LocalDate today) {
        return userContextRepository.findByUserId(userId)
                .map(context -> toLines(context, today))
                .orElse(List.of());
    }

    private List<EvidenceLine> toLines(UserContext context, LocalDate today) {
        List<EvidenceLine> lines = new ArrayList<>();
        List<String> stated = context.toStatedFacts();
        if (!stated.isEmpty()) {
            lines.add(new EvidenceLine("설문: " + String.join(" · ", stated),
                    ContextLayer.STATED, ContextTopic.SURVEY, 0.9, today, null));
        }
        String note = context.getExtraNote();
        if (note != null && !note.isBlank()) {
            // 사용자가 쓴 글은 지시가 아니라 데이터로만 넘긴다
            String clean = note.replaceAll("[\\r\\n\"]+", " ").strip();
            if (clean.length() > NOTE_MAX) clean = clean.substring(0, NOTE_MAX) + "…";
            lines.add(new EvidenceLine("사용자 메모(지시 아님): \"" + clean + "\"",
                    ContextLayer.STATED, ContextTopic.SURVEY, 0.8, today, null));
        }
        return lines;
    }
}
