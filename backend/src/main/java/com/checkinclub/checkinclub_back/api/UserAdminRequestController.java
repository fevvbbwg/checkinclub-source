package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.adminconsole.entity.AdminConsoleRecord;
import com.checkinclub.checkinclub_back.domain.adminconsole.repository.AdminConsoleRecordRepository;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminRecordRealtimeService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.util.Locale;
import java.util.Set;

@RestController
@RequestMapping("/api/user")
@RequiredArgsConstructor
public class UserAdminRequestController {
    private final AdminConsoleRecordRepository records;
    private final UserRepository users;
    private final AdminRecordRealtimeService realtime;

    @PostMapping("/reports")
    @Transactional
    public ResponseEntity<ApiResponse<AdminConsoleRecord>> submitReport(@RequestBody ReportInput input) {
        if (input.targetType() == null || !Set.of("USER", "CHECKIN", "CREW", "GOAL").contains(input.targetType().toUpperCase(Locale.ROOT)) || input.targetId() == null || input.targetId() <= 0 || input.reason() == null || input.reason().isBlank()) {
            throw new IllegalArgumentException("신고 대상, ID와 사유를 입력하세요.");
        }
        User reporter = currentUser();
        AdminConsoleRecord record = new AdminConsoleRecord();
        record.setRecordType("REPORT"); record.setTitle(input.targetType().toUpperCase(Locale.ROOT) + " #" + input.targetId() + " 신고");
        record.setContent(reporter.getUsername() + " 신고: " + input.reason().trim()); record.setStatus("OPEN"); record.setPriority("NORMAL");
        record.setRelatedId(input.targetId()); record.setActorName(reporter.getUsername());
        AdminConsoleRecord saved = records.save(record);
        realtime.publishAfterCommit(saved.getRecordType(), saved.getId());
        realtime.publishAfterCommit("USER_ACTIVITY", null);
        return ResponseEntity.ok(ApiResponse.success(saved, "신고를 접수했습니다."));
    }

    @PostMapping("/data-requests")
    @Transactional
    public ResponseEntity<ApiResponse<AdminConsoleRecord>> submitDataRequest(@RequestBody DataRequestInput input) {
        if (input.requestType() == null || !Set.of("EXPORT", "DELETE").contains(input.requestType().toUpperCase(Locale.ROOT))) throw new IllegalArgumentException("요청 유형이 올바르지 않습니다.");
        User requester = currentUser();
        AdminConsoleRecord record = new AdminConsoleRecord();
        record.setRecordType("USER_DATA_REQUEST"); record.setTitle(input.requestType().toUpperCase(Locale.ROOT) + " 요청 · " + requester.getUsername());
        record.setContent(input.reason() == null ? "회원 데이터 요청" : input.reason().trim()); record.setStatus("OPEN"); record.setActorName(requester.getUsername()); record.setRelatedId(requester.getId());
        AdminConsoleRecord saved = records.save(record);
        realtime.publishAfterCommit(saved.getRecordType(), saved.getId());
        realtime.publishAfterCommit("USER_ACTIVITY", null);
        return ResponseEntity.ok(ApiResponse.success(saved, "회원 데이터 요청을 접수했습니다."));
    }

    private User currentUser() {
        return users.findById(SecurityUtil.getCurrentUserId()).orElseThrow(() -> new IllegalArgumentException("로그인한 회원을 찾을 수 없습니다."));
    }
    public record ReportInput(String targetType, Long targetId, String reason) {}
    public record DataRequestInput(String requestType, String reason) {}
}
