package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.adminconsole.entity.AdminConsoleRecord;
import com.checkinclub.checkinclub_back.domain.adminconsole.repository.AdminConsoleRecordRepository;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminConsoleRecordService;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminConsoleRecordService.RecordInput;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminRecordRealtimeService;
import com.checkinclub.checkinclub_back.domain.personal.user.service.UserService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/admin/records")
@RequiredArgsConstructor
public class AdminConsoleRecordController {
    private final AdminConsoleRecordService service;
    private final AdminConsoleRecordRepository records;
    private final UserService users;
    private final AdminRecordRealtimeService realtime;

    @GetMapping(value = "/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter events(@RequestParam String type) {
        String normalizedType = type.toUpperCase(java.util.Locale.ROOT);
        if (!java.util.Set.of("ALL", "REPORT", "USER_DATA_REQUEST", "USER_ACTIVITY", "ADMIN_SESSION", "ADMIN_AUDIT", "PUSH").contains(normalizedType)) {
            throw new IllegalArgumentException("지원하지 않는 실시간 이벤트 유형입니다.");
        }
        return realtime.subscribe(normalizedType);
    }

    @GetMapping
    public ResponseEntity<ApiResponse<Page<AdminConsoleRecord>>> list(
            @RequestParam String type,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size
    ) {
        int boundedSize = Math.max(1, Math.min(size, 100));
        var pageable = PageRequest.of(page, boundedSize, Sort.by(Sort.Direction.DESC, "createdAt"));
        return ResponseEntity.ok(ApiResponse.success(service.list(type, status, search, pageable), "관리자 데이터 조회 성공"));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<AdminConsoleRecord>> create(@RequestBody RecordInput input) {
        return ResponseEntity.ok(ApiResponse.success(service.create(input), "관리자 데이터 저장 성공"));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<AdminConsoleRecord>> update(@PathVariable Long id, @RequestBody RecordInput input) {
        return ResponseEntity.ok(ApiResponse.success(service.update(id, input), "관리자 데이터 변경 성공"));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<AdminConsoleRecord>> archive(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success(service.archive(id), "관리자 데이터를 보관 처리했습니다."));
    }

    @DeleteMapping("/{id}/fulfill-deletion")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @Transactional
    public ResponseEntity<ApiResponse<AdminConsoleRecord>> fulfillDeletionRequest(@PathVariable Long id, @RequestBody ActionReason input) {
        if (input == null || input.reason() == null || input.reason().isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "탈퇴 처리 사유를 입력하세요.");
        AdminConsoleRecord request = records.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "탈퇴 요청을 찾을 수 없습니다."));
        if (!"USER_DATA_REQUEST".equals(request.getRecordType()) || request.getTitle() == null || !request.getTitle().startsWith("DELETE 요청 ·")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "회원이 접수한 탈퇴 요청만 처리할 수 있습니다.");
        }
        if (request.getRelatedId() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "요청에서 회원 ID를 확인할 수 없습니다.");
        if ("COMPLETED".equals(request.getStatus()) || "ARCHIVED".equals(request.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 처리된 요청입니다.");
        }

        users.deleteUserByAdmin(request.getRelatedId());
        request.setStatus("COMPLETED");
        String completedNote = "관리자가 회원의 탈퇴 요청에 따라 계정 삭제를 실행했습니다. 사유: " + input.reason().trim();
        request.setContent(request.getContent() == null || request.getContent().isBlank()
                ? completedNote
                : request.getContent() + "\n" + completedNote);
        realtime.publishAfterCommit("USER_DATA_REQUEST", request.getId());
        AdminConsoleRecord audit = new AdminConsoleRecord();
        audit.setRecordType("ADMIN_AUDIT");
        audit.setTitle("회원 탈퇴 요청 처리 · USER #" + request.getRelatedId());
        audit.setContent("회원 요청에 따라 계정을 삭제했습니다. 사유: " + input.reason().trim());
        audit.setStatus("RECORDED"); audit.setPriority("NORMAL"); audit.setRelatedId(request.getRelatedId());
        var authentication = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        audit.setActorName(authentication == null ? "unknown" : authentication.getName());
        records.save(audit);
        realtime.publishAfterCommit("ADMIN_AUDIT", audit.getId());
        realtime.publishAfterCommit("USER_ACTIVITY", null);
        return ResponseEntity.ok(ApiResponse.success(request, "탈퇴 요청과 회원 계정을 처리했습니다."));
    }

    public record ActionReason(String reason) {}
}
