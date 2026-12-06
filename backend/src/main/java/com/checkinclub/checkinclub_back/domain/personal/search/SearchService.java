package com.checkinclub.checkinclub_back.domain.personal.search;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.CheckIn;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.PersonalReport;
import com.checkinclub.checkinclub_back.domain.personal.report.repository.PersonalReportRepository;
import com.checkinclub.checkinclub_back.domain.personal.search.SearchResponse.Item;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.entity.CrewMember;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.repository.CrewMemberRepository;
import com.checkinclub.checkinclub_back.domain.social.crew.entity.Crew;
import com.checkinclub.checkinclub_back.domain.social.crew.repository.CrewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Stream;

/**
 * 통합 검색: 내 목표 · 할 일 · 체크인 · 리포트와, 내가 속했거나 공개된 크루.
 * 한 사람의 목표 · 할 일 · 리포트는 많지 않아 메모리에서 거르고, 체크인만 DB 에서 찾는다.
 */
@Service
@RequiredArgsConstructor
public class SearchService {

    static final int PER_SECTION = 5;
    static final int QUERY_MAX = 50;
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final GoalRepository goalRepository;
    private final ActionRepository actionRepository;
    private final CheckInRepository checkInRepository;
    private final PersonalReportRepository reportRepository;
    private final CrewMemberRepository crewMemberRepository;
    private final CrewRepository crewRepository;

    @Transactional(readOnly = true)
    public SearchResponse search(Long userId, String raw) {
        String q = normalize(raw);
        if (q.isEmpty()) return SearchResponse.empty("");
        LocalDate today = LocalDate.now(SEOUL);

        List<Item> goals = goalRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(g -> g.getStatus() != GoalStatus.DELETED)
                .filter(g -> matches(q, g.getTitle(), g.getDescription(), g.getCategory()))
                .sorted(Comparator.comparing((Goal g) -> g.getStatus() != GoalStatus.GOAL_ACTIVE))
                .limit(PER_SECTION)
                .map(g -> new Item(g.getId(), g.getId(), g.getTitle(), goalSub(g, today)))
                .toList();

        List<Item> tasks = actionRepository.findByUserIdAndStatus(userId, ActionStatus.ACTIVE).stream()
                .filter(a -> a.getGoal() == null || a.getGoal().getStatus() != GoalStatus.DELETED)
                .filter(a -> matches(q, a.getTitle(), a.getDescription()))
                .limit(PER_SECTION)
                .map(a -> new Item(a.getId(), a.getGoal() == null ? null : a.getGoal().getId(), a.getTitle(), taskSub(a)))
                .toList();

        List<Item> checkins = checkInRepository.searchMine(userId, escape(q), PageRequest.of(0, PER_SECTION)).stream()
                .map(c -> new Item(c.getId(), c.getAction().getGoal() == null ? null : c.getAction().getGoal().getId(),
                        c.getAction().getTitle(), checkinSub(c)))
                .toList();

        List<Item> reports = reportRepository.findAllByUser(userId).stream()
                .filter(r -> matches(q, r.getTitle(), r.getHeadline(), r.getPersonaName()))
                .limit(PER_SECTION)
                .map(r -> new Item(r.getId(), r.getGoal() == null ? null : r.getGoal().getId(), r.getTitle(),
                        r.getHeadline() == null ? "" : r.getHeadline()))
                .toList();

        return new SearchResponse(q, goals, tasks, checkins, reports, crews(userId, q));
    }

    /** 내가 속한 크루를 먼저, 그다음 공개 크루 */
    private List<Item> crews(Long userId, String q) {
        Map<Long, Crew> found = new LinkedHashMap<>();
        crewMemberRepository.findByUserIdOrderByJoinedAtDesc(userId).stream()
                .map(CrewMember::getWorkspace)
                .filter(Objects::nonNull)
                .filter(c -> matches(q, c.getName(), c.getCrewGoal()))
                .forEach(c -> found.putIfAbsent(c.getId(), c));
        crewRepository.findByNameContaining(q, PageRequest.of(0, PER_SECTION * 2)).stream()
                .filter(c -> Boolean.TRUE.equals(c.getIsPublic()))
                .forEach(c -> found.putIfAbsent(c.getId(), c));
        return found.values().stream()
                .limit(PER_SECTION)
                .map(c -> new Item(c.getId(), null, c.getName(),
                        Stream.of(c.getCrewGoal(), c.getCurrentMembersCount() == null ? null : c.getCurrentMembersCount() + "명")
                                .filter(s -> s != null && !s.isBlank()).reduce((a, b) -> a + " · " + b).orElse("")))
                .toList();
    }

    private static String goalSub(Goal g, LocalDate today) {
        if (g.getStatus() == GoalStatus.COMPLETED) return "완주";
        if (g.getStatus() == GoalStatus.PAUSED) return "잠시 멈춤";
        if (g.getTargetDate() == null) return "";
        long d = ChronoUnit.DAYS.between(today, g.getTargetDate());
        String left = d > 0 ? "D-" + d : d == 0 ? "D-day" : "기간 끝남";
        return g.getCategory() == null || g.getCategory().isBlank() ? left : left + " · " + g.getCategory();
    }

    private static String taskSub(Action a) {
        String goal = a.getGoal() == null ? null : a.getGoal().getTitle();
        String milestone = a.getMilestoneName();
        return Stream.of(milestone, goal).filter(s -> s != null && !s.isBlank()).reduce((x, y) -> x + " · " + y).orElse("");
    }

    private static String checkinSub(CheckIn c) {
        LocalDate d = c.getCheckinDate();
        String date = d == null ? "" : d.getMonthValue() + "월 " + d.getDayOfMonth() + "일";
        String detail = c.getNote() != null && !c.getNote().isBlank() ? c.getNote().strip()
                : c.getValueReported() != null ? plain(c.getValueReported()) : null;
        if (detail != null && detail.length() > 40) detail = detail.substring(0, 40) + "…";
        return detail == null ? date : date + " · " + detail;
    }

    private static String plain(BigDecimal v) {
        return v.stripTrailingZeros().toPlainString();
    }

    static boolean matches(String q, String... fields) {
        String needle = q.toLowerCase(Locale.ROOT);
        for (String f : fields) {
            if (f != null && f.toLowerCase(Locale.ROOT).contains(needle)) return true;
        }
        return false;
    }

    static String normalize(String raw) {
        if (raw == null) return "";
        String q = raw.replaceAll("\\s+", " ").strip();
        return q.length() > QUERY_MAX ? q.substring(0, QUERY_MAX) : q;
    }

    /** LIKE 의 와일드카드를 글자 그대로 찾게 한다 */
    static String escape(String q) {
        return q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
