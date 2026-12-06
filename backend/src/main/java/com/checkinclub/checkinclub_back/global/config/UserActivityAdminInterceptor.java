package com.checkinclub.checkinclub_back.global.config;

import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminRecordRealtimeService;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.UserActivityRecordService;
import com.checkinclub.checkinclub_back.global.security.CustomUserDetails;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
@RequiredArgsConstructor
@Slf4j
public class UserActivityAdminInterceptor implements HandlerInterceptor {
    private static final Pattern RELATED_ID = Pattern.compile("/(\\d+)(?:/|$)");
    private final UserActivityRecordService records;
    private final AdminRecordRealtimeService realtime;

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception exception) {
        if (response.getStatus() < 200 || response.getStatus() >= 300 || exception != null) return;

        String method = request.getMethod();
        if (!("POST".equals(method) || "PUT".equals(method) || "PATCH".equals(method) || "DELETE".equals(method))) return;

        String path = request.getRequestURI();
        // A successful write has committed by the time afterCompletion runs.
        // Refresh every open admin view even for endpoints without an activity label.
        realtime.publishAfterCommit("ALL", null);
        String action = describeAction(path, method);
        if (action == null) {
            if ("POST".equals(method) && path.matches(".*/users/signup")) {
                realtime.publishAfterCommit("USER_ACTIVITY", null);
            }
            return;
        }

        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof CustomUserDetails user)) return;

        Long relatedId = null;
        Matcher matcher = RELATED_ID.matcher(path);
        if (matcher.find()) {
            try { relatedId = Long.valueOf(matcher.group(1)); }
            catch (NumberFormatException ignored) { /* Ignore non-numeric IDs. */ }
        }

        try {
            records.record(user.getUsername(), action, method, path, relatedId);
        } catch (RuntimeException error) {
            // Activity history must not turn a successful user action into a failed API response.
            log.warn("사용자 활동 이력을 저장하지 못했습니다. userId={}, path={}", user.getUserId(), path, error);
        }
    }

    private static String describeAction(String path, String method) {
        if (path.contains("/api/admin/") || path.contains("/admin/")) return null;

        if (path.matches(".*/api/user/reports(?:/.*)?")) return "사용자 신고 접수";
        if (path.matches(".*/api/user/data-requests(?:/.*)?")) return "회원 데이터 요청 접수";
        if (path.matches(".*/users/context(?:/.*)?")) return "회원 설정 변경";
        if (path.matches(".*/users/me/push-token(?:/.*)?")) return "푸시 수신 설정 변경";

        if (path.matches(".*/(checkins|feeds)(/.*)?")) {
            if (path.contains("/comments")) return "피드 댓글 변경";
            if (path.contains("/likes") || path.contains("/reactions")) return "피드 반응 변경";
            return "체크인 피드 변경";
        }
        if (path.matches(".*/ai/recommendations(?:/.*)?")) return "AI 추천 변경";
        if (path.matches(".*/actions/\\d+/design-course(?:/.*)?")) return "목표 코스 설계";
        if (path.matches(".*/actions/\\d+/actions/(?:generate|generate-candidates|custom|select-candidates/\\d+)(?:/.*)?")) return "목표 액션 변경";
        if ("PATCH".equals(method) && path.matches(".*/actions/\\d+")) return "목표 액션 변경";
        if (path.matches(".*/goals(?:/.*)?")) {
            if (path.endsWith("/validate")) return null;
            if (path.contains("/design-course")) return "목표 코스 설계";
            if (path.endsWith("/start")) return "목표 시작";
            if (path.endsWith("/pause")) return "목표 일시정지";
            if (path.endsWith("/complete")) return "목표 완료";
            if ("DELETE".equals(method)) return "목표 삭제";
            return "목표 변경";
        }
        if (path.matches(".*/crew(?:/.*)?")) {
            if (path.endsWith("/join") || path.endsWith("/join/invite")) return "크루 가입";
            if (path.endsWith("/leave")) return "크루 탈퇴";
            if (path.contains("/invites")) return "크루 초대";
            if (path.contains("/kick/")) return "크루 멤버 변경";
            return "크루 변경";
        }
        if (path.matches(".*/profile/me(?:/.*)?")) return "프로필 변경";
        return null;
    }
}
