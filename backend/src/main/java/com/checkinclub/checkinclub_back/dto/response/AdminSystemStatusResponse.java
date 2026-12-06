package com.checkinclub.checkinclub_back.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class AdminSystemStatusResponse {
    private Double cpuUsage;      // CPU 사용률 (%), 측정 불가 시 null
    private Double memoryUsage;   // 메모리 사용률 (%), 측정 불가 시 null
    private String uptime;        // 서버 가동 시간
    private String databaseStatus; // UP, DOWN, or UNKNOWN
    private List<TaskStatus> tasks; // 자동화 스케줄러 작업 상태 목록

    @Getter
    @Builder
    public static class TaskStatus {
        private String name;      // 작업명
        private String status;    // 상태 (NORMAL, RUNNING, ERROR)
        private String lastRun;   // 마지막 실행 시간
    }
}
