package com.checkinclub.checkinclub_back.domain.personal.dashboard.service;

import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.port.CrewDirectory;
import com.checkinclub.checkinclub_back.dto.response.AdminDashboardResponse;
import com.checkinclub.checkinclub_back.dto.response.DailyCheckinCountResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminDashboardService {

    private final UserRepository userRepository;
    private final CheckInRepository checkInRepository;
    private final CrewDirectory crewDirectory;
    private final GoalRepository goalRepository;

    public AdminDashboardResponse getDashboardSummary() {
        // 1. 서비스 전체 유저 수
        long totalUsers = userRepository.count();

        // 2. 오늘 시스템 전체 체크인 수 (CheckInRepository에 해당 메서드가 없을 경우 전체 count()로 대체 가능)
        long todayCheckins = checkInRepository.countByCheckinDate(LocalDate.now());

        // 3. 현재 운영/활성화된 크루 수
        long activeCrews = crewDirectory.countActiveCrews();

        long totalCheckins = checkInRepository.count();
        long totalGoals = goalRepository.countByStatusNot(GoalStatus.DELETED);
        long activeGoals = goalRepository.countByStatus(GoalStatus.GOAL_ACTIVE);

        LocalDate today = LocalDate.now();
        LocalDate startDate = today.minusDays(6);
        Map<LocalDate, Long> checkinCounts = new HashMap<>();
        for (Object[] row : checkInRepository.countByCheckinDateBetween(startDate, today)) {
            checkinCounts.put((LocalDate) row[0], ((Number) row[1]).longValue());
        }
        List<DailyCheckinCountResponse> last7DaysCheckins = startDate.datesUntil(today.plusDays(1))
                .map(date -> new DailyCheckinCountResponse(date, checkinCounts.getOrDefault(date, 0L)))
                .toList();

        var os = java.lang.management.ManagementFactory.getOperatingSystemMXBean();
        double cpuLoad = os instanceof com.sun.management.OperatingSystemMXBean extended ? extended.getCpuLoad() : -1;
        Double systemLoad = !Double.isFinite(cpuLoad) || cpuLoad < 0 ? null : Math.round(cpuLoad * 1000.0) / 10.0;

        return AdminDashboardResponse.builder()
                .totalUsers(totalUsers)
                .totalCheckins(totalCheckins)
                .todayCheckins(todayCheckins)
                .activeCrews(activeCrews)
                .systemLoad(systemLoad)
                .totalGoals(totalGoals)
                .activeGoals(activeGoals)
                .last7DaysCheckins(last7DaysCheckins)
                .build();
    }
}
