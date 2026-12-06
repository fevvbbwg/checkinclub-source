package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.adminconsole.repository.AdminConsoleRecordRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.social.crew.enums.CrewStatus;
import com.checkinclub.checkinclub_back.domain.social.crew.repository.CrewRepository;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.List;
import java.time.temporal.ChronoUnit;

@RestController
@RequestMapping("/api/admin/stats")
@RequiredArgsConstructor
public class AdminStatsController {
    private final UserRepository users;
    private final CheckInRepository checkins;
    private final CrewRepository crews;
    private final GoalRepository goals;
    private final AdminConsoleRecordRepository records;
    private final JdbcTemplate jdbc;

    @GetMapping("/operations")
    public ResponseEntity<ApiResponse<Map<String, Object>>> operations(@RequestParam LocalDate from, @RequestParam LocalDate to) {
        if (from.isAfter(to) || ChronoUnit.DAYS.between(from, to) > 366) {
            throw new IllegalArgumentException("조회 기간은 시작일 이전부터 최대 367일까지 선택하세요.");
        }
        LocalDate after = to.plusDays(1);
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("checkins", count("select count(*) from checkins where checkin_date >= ? and checkin_date < ?", from, after));
        summary.put("activeMembers", count("select count(distinct user_id) from checkins where checkin_date >= ? and checkin_date < ?", from, after));
        summary.put("goalsStarted", count("select count(*) from goals where start_date >= ? and start_date < ? and status <> 'DELETED'", from, after));
        summary.put("goalsCompleted", count("select count(*) from goals where completed_at >= ? and completed_at < ?", from.atStartOfDay(), after.atStartOfDay()));
        long cohort = count("select count(*) from goals where start_date >= ? and start_date < ? and status <> 'DELETED'", from, after);
        long cohortCompleted = count("select count(*) from goals where start_date >= ? and start_date < ? and status = 'COMPLETED'", from, after);
        summary.put("cohortGoalsCompleted", cohortCompleted);
        summary.put("cohortCompletionRate", percent(cohortCompleted, cohort));
        summary.put("pausedGoalsInCohort", count("select count(*) from goals where start_date >= ? and start_date < ? and status = 'PAUSED'", from, after));
        summary.put("overdueActiveGoals", count("select count(*) from goals where target_date < ? and status in ('GOAL_ACTIVE', 'ACTIVE')", LocalDate.now()));
        summary.put("reports", count("select count(*) from admin_console_records where record_type = 'REPORT' and status <> 'ARCHIVED' and created_at >= ? and created_at < ?", from.atStartOfDay(), after.atStartOfDay()));
        summary.put("openReports", count("select count(*) from admin_console_records where record_type = 'REPORT' and status in ('OPEN', 'IN_PROGRESS')"));
        summary.put("repeatedReportTargets", count("select count(*) from (select split_part(title, ' #', 1) as target_type, related_id from admin_console_records where record_type = 'REPORT' and related_id is not null and status <> 'ARCHIVED' and created_at >= ? and created_at < ? group by 1, 2 having count(*) > 1) grouped", from.atStartOfDay(), after.atStartOfDay()));
        summary.put("reportsWithResolutionTime", count("select count(*) from admin_console_records where record_type = 'REPORT' and resolution_at is not null and created_at >= ? and created_at < ?", from.atStartOfDay(), after.atStartOfDay()));
        Double hours = jdbc.queryForObject("select round((avg(extract(epoch from resolution_at - created_at)) / 3600)::numeric, 1) from admin_console_records where record_type = 'REPORT' and resolution_at is not null and created_at >= ? and created_at < ?", Double.class, from.atStartOfDay(), after.atStartOfDay());
        summary.put("averageReportResolutionHours", hours == null ? 0 : hours);
        summary.put("dataRequests", count("select count(*) from admin_console_records where record_type = 'USER_DATA_REQUEST' and created_at >= ? and created_at < ?", from.atStartOfDay(), after.atStartOfDay()));

        List<Map<String, Object>> daily = jdbc.queryForList("""
                select d.day::date as date,
                    (select count(*) from checkins c where c.checkin_date = d.day) as checkins,
                    (select count(distinct c.user_id) from checkins c where c.checkin_date = d.day) as "activeMembers",
                    (select count(*) from goals g where g.start_date = d.day and g.status <> 'DELETED') as "goalsStarted",
                    (select count(*) from goals g where g.completed_at >= d.day and g.completed_at < d.day + interval '1 day') as "goalsCompleted",
                    (select count(*) from goals g where g.start_date = d.day and g.status = 'PAUSED') as "pausedGoals",
                    (select count(*) from admin_console_records r where r.record_type = 'REPORT' and r.status <> 'ARCHIVED' and r.created_at >= d.day and r.created_at < d.day + interval '1 day') as reports,
                    (select count(*) from admin_console_records r where r.record_type = 'USER_DATA_REQUEST' and r.created_at >= d.day and r.created_at < d.day + interval '1 day') as "dataRequests"
                from generate_series(cast(? as date), cast(? as date), interval '1 day') d(day)
                order by d.day
                """, from, to);

        List<Map<String, Object>> lowParticipationCrews = jdbc.queryForList("""
                select w.workspace_id as "crewId", w.name as "crewName", w.current_members_count as "currentMembers",
                count(distinct c.user_id) filter (where c.checkin_date >= ? and c.checkin_date < ?) as "activeMembers",
                count(distinct c.user_id) filter (where c.checkin_date >= ? and c.checkin_date < ?) as "previousActiveMembers"
                from workspaces w left join goals g on g.workspace_id = w.workspace_id
                left join actions a on a.goal_id = g.goal_id left join checkins c on c.action_id = a.action_id
                where w.status in ('RECRUITING','WAITING_TO_START','IN_PROGRESS')
                group by w.workspace_id, w.name, w.current_members_count
                order by count(distinct c.user_id) filter (where c.checkin_date >= ? and c.checkin_date < ?) asc, w.workspace_id
                limit 10
                """, from, after, from.minusDays(ChronoUnit.DAYS.between(from, after)), from, from, after);
        for (var crew : lowParticipationCrews) {
            long members = ((Number) crew.get("currentMembers")).longValue();
            long active = ((Number) crew.get("activeMembers")).longValue();
            long previous = ((Number) crew.get("previousActiveMembers")).longValue();
            crew.put("participationRate", percent(active, members));
            crew.put("participationChangePercentagePoints", percent(active - previous, members));
        }
        List<Map<String, Object>> categories = jdbc.queryForList("""
                select case when upper(title) like '%CHECKIN%' then 'CHECKIN'
                            when upper(title) like '%COMMENT%' then 'COMMENT'
                            when upper(title) like '%FEED%' then 'FEED' else 'OTHER' end as type, count(*) as count
                from admin_console_records where record_type = 'REPORT' and status <> 'ARCHIVED'
                and created_at >= ? and created_at < ? group by 1 order by count desc
                """, from.atStartOfDay(), after.atStartOfDay());
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("from", from.toString()); data.put("to", to.toString());
        data.put("summary", summary); data.put("dailyTrend", daily);
        data.put("lowParticipationCrews", lowParticipationCrews); data.put("reportCategories", categories);
        return ResponseEntity.ok(ApiResponse.success(data, "기간별 운영 통계 조회 성공"));
    }

    private long count(String sql, Object... args) {
        return jdbc.queryForObject(sql, Long.class, args);
    }

    private double percent(long value, long total) {
        return total == 0 ? 0 : Math.round(value * 1000.0 / total) / 10.0;
    }

    @GetMapping("/summary")
    public ResponseEntity<ApiResponse<Map<String, Object>>> summary() {
        var allGoals = goals.findAll();
        long activeCrews = crews.countByStatus(CrewStatus.RECRUITING) + crews.countByStatus(CrewStatus.WAITING_TO_START) + crews.countByStatus(CrewStatus.IN_PROGRESS);
        long activeGoals = allGoals.stream().filter(goal -> goal.getStatus() != null && goal.getStatus().name().contains("ACTIVE")).count();
        long reports = records.countByRecordTypeAndStatusNot("REPORT", "ARCHIVED");
        long openReports = records.countByRecordTypeAndStatusIn("REPORT", java.util.List.of("OPEN", "IN_PROGRESS"));
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("totalUsers", users.count());
        data.put("totalCheckins", checkins.count());
        data.put("todayCheckins", checkins.countByCheckinDate(LocalDate.now()));
        data.put("activeCrews", activeCrews);
        data.put("totalGoals", allGoals.size());
        data.put("activeGoals", activeGoals);
        data.put("totalReports", reports);
        data.put("openReports", openReports);
        data.put("totalNotices", records.countByRecordType("NOTICE"));
        data.put("totalPushRequests", records.countByRecordType("PUSH"));
        return ResponseEntity.ok(ApiResponse.success(data, "통계 요약 조회 성공"));
    }
}
