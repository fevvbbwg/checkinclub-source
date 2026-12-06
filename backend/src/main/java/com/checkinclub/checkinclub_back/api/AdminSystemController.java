package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.dto.response.AdminSystemStatusResponse;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminConsoleRecordService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.lang.management.ManagementFactory;
import java.time.Duration;
import java.util.Locale;
import javax.sql.DataSource;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.RequestParam;
import java.sql.SQLException;
import java.util.List;
import com.checkinclub.checkinclub_back.domain.adminconsole.entity.AdminConsoleRecord;

@RestController
@RequestMapping("/api/admin/system")
@RequiredArgsConstructor
public class AdminSystemController {
    private final DataSource dataSource;
    private final AdminConsoleRecordService records;

    @GetMapping("/status")
    public ResponseEntity<ApiResponse<AdminSystemStatusResponse>> getSystemStatus() {
        var os = ManagementFactory.getOperatingSystemMXBean();
        Double cpuUsage = os instanceof com.sun.management.OperatingSystemMXBean extended
                ? nullablePercent(extended.getCpuLoad() * 100)
                : null;
        Runtime runtime = Runtime.getRuntime();
        Double memoryUsage = runtime.maxMemory() > 0
                ? nullablePercent((double) (runtime.totalMemory() - runtime.freeMemory()) / runtime.maxMemory() * 100)
                : null;
        String uptime = formatUptime(ManagementFactory.getRuntimeMXBean().getUptime());
        String databaseStatus;
        try (var connection = dataSource.getConnection()) {
            databaseStatus = connection.isValid(2) ? "UP" : "DOWN";
        } catch (SQLException exception) {
            databaseStatus = "DOWN";
        }

        AdminSystemStatusResponse response = AdminSystemStatusResponse.builder()
                .cpuUsage(cpuUsage)
                .memoryUsage(memoryUsage)
                .uptime(uptime)
                .databaseStatus(databaseStatus)
                .tasks(null)
                .build();
        return ResponseEntity.ok(ApiResponse.success(response, "시스템 상태 조회 성공"));
    }

    @GetMapping("/errors")
    public ResponseEntity<ApiResponse<List<AdminConsoleRecord>>> getRecentErrors(@RequestParam(defaultValue = "30") int limit) {
        int boundedLimit = Math.max(1, Math.min(limit, 100));
        var page = records.list("SYSTEM_ERROR", null, null, PageRequest.of(0, boundedLimit, Sort.by(Sort.Direction.DESC, "createdAt")));
        return ResponseEntity.ok(ApiResponse.success(page.getContent(), "기록된 시스템 오류 조회 성공"));
    }

    private static Double nullablePercent(double value) {
        if (!Double.isFinite(value) || value < 0) return null;
        return Math.round(value * 10.0) / 10.0;
    }

    private static String formatUptime(long uptimeMillis) {
        Duration duration = Duration.ofMillis(uptimeMillis);
        long days = duration.toDays();
        long hours = duration.toHoursPart();
        long minutes = duration.toMinutesPart();
        return String.format(Locale.ROOT, "%d일 %d시간 %d분", days, hours, minutes);
    }
}
