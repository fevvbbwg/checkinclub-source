package com.checkinclub.checkinclub_back.domain.ai.brain.source;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextLayer;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextSource;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextTopic;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** ② 지금 상태 — 오늘 할 일과 연속 기록 */
@Component
@RequiredArgsConstructor
public class TodayContextSource implements ContextSource {

    static final int TITLE_MAX = 20;
    static final int TITLES_SHOWN = 3;

    private final DailyCheckinTaskRepository taskRepository;
    private final UserRepository userRepository;

    @Override
    @Transactional(readOnly = true)
    public List<EvidenceLine> collect(Long userId, LocalDate today) {
        List<EvidenceLine> lines = new ArrayList<>();
        lines.add(EvidenceLine.of(todayTasks(userId, today), ContextLayer.STATE, ContextTopic.TODAY_TASKS, today));

        userRepository.findById(userId).ifPresent(user -> {
            int current = user.getCurrentStreak() == null ? 0 : user.getCurrentStreak();
            int longest = user.getLongestStreak() == null ? 0 : user.getLongestStreak();
            lines.add(EvidenceLine.of(String.format("현재 연속 체크인 %d일 (최고 %d일)", current, longest),
                    ContextLayer.STATE, ContextTopic.STREAK, today));
        });
        return lines;
    }

    private String todayTasks(Long userId, LocalDate today) {
        List<DailyCheckinTask> tasks = taskRepository.findByUserIdAndTaskDateOrderByCreatedAtAsc(userId, today).stream()
                .filter(t -> t.getStatus() != ActionTaskStatusType.SKIPPED)
                .toList();
        if (tasks.isEmpty()) return "오늘 예정된 할 일 없음";

        List<String> remaining = tasks.stream()
                .filter(t -> t.getStatus() != ActionTaskStatusType.COMPLETED)
                .map(t -> shorten(t.getTitle()))
                .toList();
        long done = tasks.size() - remaining.size();
        if (remaining.isEmpty()) return String.format("오늘 할 일 %d개 모두 완료", tasks.size());

        String shown = String.join(", ", remaining.subList(0, Math.min(TITLES_SHOWN, remaining.size())));
        String more = remaining.size() > TITLES_SHOWN ? " 외 " + (remaining.size() - TITLES_SHOWN) + "개" : "";
        return String.format("오늘 할 일 %d개 중 %d개 완료 · 남은 것: %s%s", tasks.size(), done, shown, more);
    }

    private static String shorten(String title) {
        if (title == null) return "할 일";
        String clean = title.replaceAll("[\\r\\n\"]+", " ").strip();
        return clean.length() > TITLE_MAX ? clean.substring(0, TITLE_MAX) + "…" : clean;
    }
}
