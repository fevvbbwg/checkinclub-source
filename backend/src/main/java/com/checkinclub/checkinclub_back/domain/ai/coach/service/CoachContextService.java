package com.checkinclub.checkinclub_back.domain.ai.coach.service;

import com.checkinclub.checkinclub_back.domain.ai.coach.entity.DailyCondition;
import com.checkinclub.checkinclub_back.domain.ai.coach.entity.UserSituation;
import com.checkinclub.checkinclub_back.domain.ai.coach.enums.CoachStyle;
import com.checkinclub.checkinclub_back.domain.ai.coach.enums.SituationType;
import com.checkinclub.checkinclub_back.domain.ai.coach.repository.DailyConditionRepository;
import com.checkinclub.checkinclub_back.domain.ai.coach.repository.UserSituationRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

/** 컨디션 · 상황 모드 · 코칭 스타일 */
@Service
@RequiredArgsConstructor
public class CoachContextService {

    static final int NOTE_MAX = 100;
    static final int SITUATION_MAX_DAYS = 60;
    public static final int SITUATION_MAX_OPEN = 3;

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final DailyConditionRepository conditionRepository;
    private final UserSituationRepository situationRepository;
    private final UserRepository userRepository;

    public LocalDate today() {
        return LocalDate.now(SEOUL);
    }

    // ── 컨디션 ─────────────────────────────────────────────

    @Transactional(readOnly = true)
    public Optional<DailyCondition> findCondition(Long userId, LocalDate date) {
        return conditionRepository.findByUserIdAndDate(userId, date);
    }

    @Transactional
    public DailyCondition saveTodayCondition(Long userId, Integer score, String note) {
        if (score == null || score < 1 || score > 5) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "컨디션은 1부터 5 사이로 골라 주세요.");
        }
        String cleanNote = cleanNote(note);
        LocalDate today = today();
        return conditionRepository.findByUserIdAndDate(userId, today)
                .map(existing -> {
                    existing.update(score, cleanNote);
                    return existing;
                })
                .orElseGet(() -> conditionRepository.save(DailyCondition.builder()
                        .userId(userId).date(today).score(score).note(cleanNote).build()));
    }

    // ── 상황 모드 ───────────────────────────────────────────

    /** 진행 중이거나 예정인 상황 */
    @Transactional(readOnly = true)
    public List<UserSituation> findOpenSituations(Long userId, LocalDate today) {
        return situationRepository.findByUserIdAndEndDateGreaterThanEqualOrderByStartDateAsc(userId, today);
    }

    @Transactional
    public UserSituation addSituation(Long userId, String type, LocalDate startDate, LocalDate endDate, String note) {
        SituationType situationType = parseType(type);
        LocalDate today = today();
        LocalDate start = startDate == null ? today : startDate;
        if (start.isBefore(today)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "시작일은 오늘이나 그 뒤로 골라 주세요.");
        }
        if (endDate == null || endDate.isBefore(start)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "끝나는 날은 시작일과 같거나 그 뒤여야 해요.");
        }
        if (endDate.isAfter(start.plusDays(SITUATION_MAX_DAYS - 1))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "상황 모드는 최대 " + SITUATION_MAX_DAYS + "일까지 켤 수 있어요.");
        }
        if (findOpenSituations(userId, today).size() >= SITUATION_MAX_OPEN) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST, "상황 모드는 동시에 " + SITUATION_MAX_OPEN + "개까지 켤 수 있어요.");
        }
        return situationRepository.save(UserSituation.builder()
                .userId(userId).type(situationType).startDate(start).endDate(endDate).note(cleanNote(note))
                .build());
    }

    /** 끄기. 오늘이나 그 뒤에 시작하는 것은 지우고, 그 전부터 이어지던 것은 어제로 끝낸다 */
    @Transactional
    public void endSituation(Long userId, Long situationId) {
        UserSituation situation = situationRepository.findById(situationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_REQUEST, "상황 모드를 찾을 수 없어요."));
        if (!situation.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }
        LocalDate today = today();
        if (!situation.getStartDate().isBefore(today)) {
            situationRepository.delete(situation);
        } else {
            situation.endBefore(today);
        }
    }

    // ── 코칭 스타일 ─────────────────────────────────────────

    @Transactional(readOnly = true)
    public CoachStyle getStyle(Long userId) {
        return userRepository.findById(userId)
                .map(user -> CoachStyle.fromNullable(user.getCoachStyle()))
                .orElse(CoachStyle.WARM);
    }

    @Transactional
    public CoachStyle setStyle(Long userId, String style) {
        CoachStyle parsed;
        try {
            parsed = CoachStyle.valueOf(style == null ? "" : style.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "코칭 스타일은 WARM, FIRM, DATA 중 하나예요.");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        user.setCoachStyle(parsed.name());
        return parsed;
    }

    private static SituationType parseType(String type) {
        try {
            return SituationType.valueOf(type == null ? "" : type.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "상황 종류는 EXAM, BUSY, TRAVEL, REST, OTHER 중 하나예요.");
        }
    }

    private static String cleanNote(String note) {
        if (note == null || note.isBlank()) return null;
        String clean = note.strip();
        if (clean.length() > NOTE_MAX) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "메모는 " + NOTE_MAX + "자까지 적을 수 있어요.");
        }
        return clean;
    }
}
