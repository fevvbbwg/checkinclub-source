package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.notification.dto.response.NotificationResponse;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationQueryService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationQueryService notificationQueryService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<NotificationResponse>>> getMyNotifications(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        List<NotificationResponse> response = notificationQueryService.getMyNotifications(userId, page, size);
        return ResponseEntity.ok(ApiResponse.success(response, "알림 목록을 조회했습니다."));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<ApiResponse<Long>> getUnreadCount() {
        Long userId = SecurityUtil.getCurrentUserId();
        long count = notificationQueryService.getUnreadCount(userId);
        return ResponseEntity.ok(ApiResponse.success(count, "안 읽은 알림 개수를 조회했습니다."));
    }

    @PatchMapping("/{notificationId}/read")
    public ResponseEntity<ApiResponse<Void>> markAsRead(@PathVariable Long notificationId) {
        Long userId = SecurityUtil.getCurrentUserId();
        notificationQueryService.markAsRead(notificationId, userId);
        return ResponseEntity.ok(ApiResponse.success(null, "알림을 읽음 처리했습니다."));
    }

    @PatchMapping("/read-all")
    public ResponseEntity<ApiResponse<Void>> markAllAsRead() {
        Long userId = SecurityUtil.getCurrentUserId();
        notificationQueryService.markAllAsRead(userId);
        return ResponseEntity.ok(ApiResponse.success(null, "모든 알림을 읽음 처리했습니다."));
    }
}
