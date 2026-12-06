package com.checkinclub.checkinclub_back.domain.ai.memory.learn;

import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemorySource;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryVerdict;
import com.checkinclub.checkinclub_back.domain.ai.memory.learn.FactExtraction.Draft;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * 새로 들은 사실을 이미 아는 것과 비교해 강화 · 반박 · 신규를 정한다.
 * AI 가 고른 번호를 먼저 보고, 놓친 중복은 문장 유사도로 한 번 더 잡는다.
 */
public class FactMergePolicy {

    /** 이만큼 비슷하면 같은 말로 본다 */
    static final double SAME_THRESHOLD = 0.55;
    /** 처음 들은 사실. 사용자가 직접 말한 것이라 바로 쓰되 가장 낮은 신뢰도로 둔다 */
    public static final double NEW_CONFIDENCE = UserMemory.ACTIVE_THRESHOLD;
    /** 사용자가 정한 내용과 어긋나면 후보로만 둔다. 확인해 주면 쓴다 */
    public static final double CANDIDATE_CONFIDENCE = 0.3;
    public static final double REINFORCE_STEP = 0.15;
    public static final double LEARNED_MAX = 0.9;

    public enum Action {
        SKIP_REJECTED,  // 사용자가 달라요 한 것과 같다. 다시 살리지 않는다
        SKIP_KNOWN,     // 사용자가 알려 준 것과 같다
        REINFORCE,      // 대화에서 들은 것과 같다. 신뢰도를 올린다
        REPLACE,        // 대화에서 들은 것을 뒤집는다. 옛 사실은 이력으로 남긴다
        CANDIDATE,      // 사용자가 정한 것과 어긋난다. 확인 전까지 쓰지 않는다
        NEW
    }

    public record Decision(Action action, UserMemory target) {}

    /**
     * @param known    프롬프트에 번호를 붙여 넘긴 사실. 대화에서 들은 것과 사용자가 알려 준 것
     * @param rejected 사용자가 달라요 한 사실
     */
    public Decision decide(Draft draft, List<UserMemory> known, List<UserMemory> rejected) {
        boolean wasRejected = rejected.stream()
                .anyMatch(m -> FactExtraction.similarity(m.getStatement(), draft.statement()) >= SAME_THRESHOLD);
        if (wasRejected) return new Decision(Action.SKIP_REJECTED, null);

        UserMemory same = pick(known, draft.sameAs())
                .or(() -> mostSimilar(known, draft.statement()))
                .orElse(null);
        if (same != null) {
            return isLearned(same) ? new Decision(Action.REINFORCE, same) : new Decision(Action.SKIP_KNOWN, same);
        }

        UserMemory opposite = pick(known, draft.replaces()).orElse(null);
        if (opposite != null) {
            return isLearned(opposite) && opposite.getUserVerdict() != MemoryVerdict.CONFIRMED
                    ? new Decision(Action.REPLACE, opposite)
                    : new Decision(Action.CANDIDATE, opposite);
        }
        return new Decision(Action.NEW, null);
    }

    private static boolean isLearned(UserMemory m) {
        return m.getSource() == MemorySource.AI_EXTRACT;
    }

    private static Optional<UserMemory> pick(List<UserMemory> known, Integer oneBased) {
        return oneBased == null || oneBased < 1 || oneBased > known.size()
                ? Optional.empty()
                : Optional.of(known.get(oneBased - 1));
    }

    private static Optional<UserMemory> mostSimilar(List<UserMemory> known, String statement) {
        return known.stream()
                .filter(m -> FactExtraction.similarity(m.getStatement(), statement) >= SAME_THRESHOLD)
                .max(Comparator.comparingDouble(m -> FactExtraction.similarity(m.getStatement(), statement)));
    }
}
