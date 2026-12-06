package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.social.crewNotice.dto.request.CrewNoticeCreateRequest;
import com.checkinclub.checkinclub_back.domain.social.crewNotice.dto.request.CrewNoticeUpdateRequest;
import com.checkinclub.checkinclub_back.domain.social.crewNotice.dto.response.CrewNoticeResponse;
import com.checkinclub.checkinclub_back.domain.social.crewNotice.service.CrewNoticeService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class CrewNoticeController {

    private final CrewNoticeService crewNoticeService;

    @PostMapping("/crew/{crewId}/notices")
    public ResponseEntity<ApiResponse<CrewNoticeResponse>> createNotice(
            @PathVariable Long crewId,
            @Valid @RequestBody CrewNoticeCreateRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        CrewNoticeResponse response = crewNoticeService.createNotice(userId, crewId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(response, "공지사항을 등록했습니다."));
    }

    @PutMapping("/crew/{crewId}/notices/{noticeId}")
    public ResponseEntity<ApiResponse<CrewNoticeResponse>> updateNotice(
            @PathVariable Long crewId,
            @PathVariable Long noticeId,
            @Valid @RequestBody CrewNoticeUpdateRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        CrewNoticeResponse response = crewNoticeService.updateNotice(userId, crewId, noticeId, request);
        return ResponseEntity.ok(ApiResponse.success(response, "공지사항을 수정했습니다."));
    }

    @DeleteMapping("/crew/{crewId}/notices/{noticeId}")
    public ResponseEntity<ApiResponse<Void>> deleteNotice(
            @PathVariable Long crewId,
            @PathVariable Long noticeId
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        crewNoticeService.deleteNotice(userId, crewId, noticeId);
        return ResponseEntity.ok(ApiResponse.success(null, "공지사항을 삭제했습니다."));
    }

    @GetMapping("/query/crews/{crewId}/notices")
    public ResponseEntity<ApiResponse<List<CrewNoticeResponse>>> getNotices(
            @PathVariable Long crewId
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        List<CrewNoticeResponse> notices = crewNoticeService.getNotices(userId, crewId);
        return ResponseEntity.ok(ApiResponse.success(notices, "공지사항 목록을 조회했습니다."));
    }
}
