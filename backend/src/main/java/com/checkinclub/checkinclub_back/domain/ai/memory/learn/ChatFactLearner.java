package com.checkinclub.checkinclub_back.domain.ai.memory.learn;

import com.checkinclub.checkinclub_back.domain.ai.brain.BrainPurpose;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.repository.AiEventLogRepository;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.service.AiEventLogService;
import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemorySource;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryStatus;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryVerdict;
import com.checkinclub.checkinclub_back.domain.ai.memory.learn.FactExtraction.Draft;
import com.checkinclub.checkinclub_back.domain.ai.memory.learn.FactMergePolicy.Action;
import com.checkinclub.checkinclub_back.domain.ai.memory.learn.FactMergePolicy.Decision;
import com.checkinclub.checkinclub_back.domain.ai.memory.repository.UserMemoryRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.port.LlmPort;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

/** 대화 한 마디에서 사실을 뽑아 user_memory 에 합친다 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ChatFactLearner {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    /** 하루에 AI 로 뽑아 보는 횟수. 비용과 과한 기억을 함께 막는다 */
    static final int DAILY_MAX = 30;
    /** 프롬프트에 함께 넘기는 이미 아는 사실 수 */
    static final int KNOWN_MAX = 15;
    /** 기간이 있는 일은 이만큼 기억한다 */
    static final int TEMPORARY_DAYS = 14;
    /** 대화에서 들은 사실을 동시에 쓰는 최대 수. 넘치면 오래된 것부터 약해짐으로 내린다 */
    static final int OPEN_MAX = 30;
    /** 이 기간 다시 듣지 못하면 약해짐으로 내린다 */
    public static final int STALE_DAYS = 30;
    private static final int MESSAGE_IDS_KEPT = 5;

    private final UserRepository userRepository;
    private final UserMemoryRepository memoryRepository;
    private final AiEventLogRepository eventLogRepository;
    private final AiEventLogService eventLogService;
    private final LlmPort llm;
    private final PlatformTransactionManager transactionManager;

    private final FactExtraction extraction = new FactExtraction();
    private final FactMergePolicy policy = new FactMergePolicy();

    public record Applied(Action action, Long memoryId, String statement) {}

    /** @return 반영한 결과. AI 를 부르지 않았으면 빈 목록 */
    public List<Applied> learn(Long userId, Long messageId, String message) {
        boolean enabled = userRepository.findById(userId)
                .map(u -> !Boolean.FALSE.equals(u.getChatLearning()))
                .orElse(false);
        if (!enabled || !FactExtraction.worthTrying(message)) return List.of();

        LocalDate today = LocalDate.now(SEOUL);
        if (eventLogRepository.countByUserIdAndPurposeAndCreatedAtAfter(
                userId, BrainPurpose.MEMORY_EXTRACT, today.atStartOfDay()) >= DAILY_MAX) {
            return List.of();
        }

        List<UserMemory> known = known(userId, today);
        String prompt = extraction.prompt(message, known.stream().map(UserMemory::getStatement).toList());
        long startedAt = System.currentTimeMillis();
        String raw;
        try {
            raw = llm.callAiJson(prompt);
        } catch (Exception e) {
            log.warn("사실 뽑기 AI 호출 실패 userId={} | {}", userId, e.getMessage());
            return List.of();
        }
        long latencyMs = System.currentTimeMillis() - startedAt;

        List<Draft> drafts = extraction.parse(raw, message, known.size());
        List<Long> knownIds = known.stream().map(UserMemory::getId).toList();
        List<Applied> applied = drafts.isEmpty() ? List.of()
                : new TransactionTemplate(transactionManager)
                        .execute(status -> apply(userId, messageId, drafts, knownIds, today));

        eventLogService.record(new AiEventLogService.AiCall(
                BrainPurpose.MEMORY_EXTRACT, userId, FactExtraction.PROMPT_VERSION, message,
                new ContextBundle(List.of(), applied.stream().map(Applied::memoryId).filter(Objects::nonNull).toList()),
                raw, latencyMs, "AI_CHAT_MESSAGE", messageId));
        return applied;
    }

    /** 대화에서 들은 것과 사용자가 알려 준 것. 최근에 들은 순서 */
    private List<UserMemory> known(Long userId, LocalDate today) {
        List<UserMemory> learned = memoryRepository.findByUserIdAndSource(userId, MemorySource.AI_EXTRACT).stream()
                .filter(m -> m.getStatus() != MemoryStatus.DISCARDED)
                .toList();
        List<UserMemory> notes = memoryRepository.findByUserIdAndSource(userId, MemorySource.USER_STATED).stream()
                .filter(m -> m.isUsableOn(today))
                .toList();
        List<UserMemory> all = new ArrayList<>(learned);
        all.addAll(notes);
        all.sort(Comparator.comparing(UserMemory::getLastSeen).thenComparing(UserMemory::getId).reversed());
        return all.subList(0, Math.min(KNOWN_MAX, all.size()));
    }

    private List<Applied> apply(Long userId, Long messageId, List<Draft> drafts, List<Long> knownIds, LocalDate today) {
        // 프롬프트에 넘긴 순서 그대로 다시 읽어 번호가 어긋나지 않게 한다
        Map<Long, UserMemory> byId = new HashMap<>();
        memoryRepository.findAllById(knownIds).forEach(m -> byId.put(m.getId(), m));
        List<UserMemory> known = knownIds.stream().map(byId::get).filter(Objects::nonNull).toList();
        if (known.size() != knownIds.size()) known = List.of();
        List<UserMemory> rejected = memoryRepository.findByUserIdAndUserVerdict(userId, MemoryVerdict.REJECTED);

        List<Applied> out = new ArrayList<>();
        for (Draft draft : drafts) {
            Decision decision = policy.decide(draft, known, rejected);
            LocalDate until = draft.temporary() ? today.plusDays(TEMPORARY_DAYS - 1) : null;
            switch (decision.action()) {
                case SKIP_REJECTED, SKIP_KNOWN -> out.add(new Applied(decision.action(), null, draft.statement()));
                case REINFORCE -> {
                    UserMemory target = decision.target();
                    target.reinforce(FactMergePolicy.REINFORCE_STEP, FactMergePolicy.LEARNED_MAX, today, until,
                            heard(target.getEvidence(), messageId));
                    out.add(new Applied(Action.REINFORCE, target.getId(), draft.statement()));
                }
                case REPLACE -> {
                    UserMemory created = save(userId, messageId, draft, FactMergePolicy.NEW_CONFIDENCE, until, today);
                    decision.target().supersede(created.getId());
                    out.add(new Applied(Action.REPLACE, created.getId(), draft.statement()));
                }
                case CANDIDATE -> {
                    UserMemory created = save(userId, messageId, draft, FactMergePolicy.CANDIDATE_CONFIDENCE, until, today);
                    out.add(new Applied(Action.CANDIDATE, created.getId(), draft.statement()));
                }
                case NEW -> {
                    UserMemory created = save(userId, messageId, draft, FactMergePolicy.NEW_CONFIDENCE, until, today);
                    out.add(new Applied(Action.NEW, created.getId(), draft.statement()));
                }
            }
        }
        trimOpen(userId);
        return out;
    }

    private UserMemory save(Long userId, Long messageId, Draft draft, double confidence, LocalDate until, LocalDate today) {
        return memoryRepository.save(UserMemory.builder()
                .userId(userId)
                .kind(draft.kind())
                .statement(draft.statement())
                .confidence(confidence)
                .source(MemorySource.AI_EXTRACT)
                .evidence(heard(null, messageId))
                .lastSeen(today)
                .status(UserMemory.statusFor(confidence))
                .validUntil(until)
                .build());
    }

    /** 몇 번 들었는지와 최근 메시지 id 몇 개 */
    static Map<String, Object> heard(Map<String, Object> before, Long messageId) {
        int mentions = 0;
        List<Long> ids = new ArrayList<>();
        if (before != null) {
            if (before.get("mentions") instanceof Number n) mentions = n.intValue();
            if (before.get("messageIds") instanceof List<?> list) {
                list.stream().filter(Number.class::isInstance).map(o -> ((Number) o).longValue()).forEach(ids::add);
            }
        }
        if (messageId != null && !ids.contains(messageId)) ids.add(messageId);
        if (ids.size() > MESSAGE_IDS_KEPT) ids = new ArrayList<>(ids.subList(ids.size() - MESSAGE_IDS_KEPT, ids.size()));
        Map<String, Object> evidence = new LinkedHashMap<>();
        evidence.put("mentions", mentions + 1);
        evidence.put("messageIds", ids);
        return evidence;
    }

    // 확인받지 않은 것 중 가장 오래 못 들은 것부터 내린다
    private void trimOpen(Long userId) {
        List<UserMemory> open = memoryRepository.findByUserIdAndSource(userId, MemorySource.AI_EXTRACT).stream()
                .filter(m -> m.getStatus() == MemoryStatus.ACTIVE || m.getStatus() == MemoryStatus.CANDIDATE)
                .filter(m -> m.getUserVerdict() != MemoryVerdict.CONFIRMED)
                .sorted(Comparator.comparing(UserMemory::getLastSeen).thenComparing(UserMemory::getId))
                .toList();
        for (int i = 0; i < open.size() - OPEN_MAX; i++) open.get(i).weaken();
    }

    /** 오래 다시 듣지 못한 사실을 약해짐으로 내린다. 사용자가 맞다고 한 것은 그대로 둔다 */
    public int weakenStale(LocalDate today) {
        Integer count = new TransactionTemplate(transactionManager).execute(status -> {
            List<UserMemory> stale = memoryRepository.findBySourceAndStatusAndLastSeenBefore(
                    MemorySource.AI_EXTRACT, MemoryStatus.ACTIVE, today.minusDays(STALE_DAYS));
            int n = 0;
            for (UserMemory m : stale) {
                if (m.getUserVerdict() == MemoryVerdict.CONFIRMED) continue;
                m.weaken();
                n++;
            }
            return n;
        });
        return count == null ? 0 : count;
    }
}
