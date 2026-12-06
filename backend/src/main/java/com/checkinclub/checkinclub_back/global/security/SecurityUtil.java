package com.checkinclub.checkinclub_back.global.security;

import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

@Slf4j
public class SecurityUtil {

    private SecurityUtil() {}

    /**
     * 현재 접속한 사용자의 ID를 가져옵니다.
     * SecurityContext에 저장된 인증 정보를 바탕으로 유저 ID를 반환합니다.
     */
    public static Long getCurrentUserId() {
        // 1. SecurityContext에서 인증 객체를 꺼냅니다.
        final Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

        // 2. 인증 정보가 없거나 인증되지 않은 경우 예외를 던집니다.
        if (authentication == null || !authentication.isAuthenticated()) {
            log.error("[SecurityUtil] 인증 정보가 없거나 인증되지 않은 사용자입니다.");
            throw new RuntimeException("인증 정보가 없습니다.");
        }

        Object principal = authentication.getPrincipal();

        // 3. Principal이 CustomUserDetails(정상 로그인 유저)인 경우 ID 반환
        if (principal instanceof CustomUserDetails userDetails) {
            return userDetails.getUserId();
        }

        // 4. 익명 사용자(anonymousUser)인 경우 에러 처리
        if (principal instanceof String) {
            log.error("[SecurityUtil] principal이 String임: {} -> 로그인 세션 만료 가능성", principal);
            throw new RuntimeException("사용자 정보를 찾을 수 없습니다. 로그인 상태를 확인해주세요.");
        }

        log.error("[SecurityUtil] 알 수 없는 principal 타입: {}", principal.getClass().getName());
        throw new RuntimeException("사용자 정보를 찾을 수 없습니다.");
    }
}