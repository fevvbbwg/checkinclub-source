package com.checkinclub.checkinclub_back.global.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 로그인·가입·계정 찾기 API에 IP별 시도 횟수 제한을 건다.
 * 비밀번호 대입이나 인증 메일 남발을 막기 위한 것으로, 서버 한 대 기준 메모리에만 기록한다.
 */
public class AuthRateLimitFilter extends OncePerRequestFilter {

    private record Rule(int maxRequests, long windowMillis) {}

    private static final long MINUTE = 60_000L;

    // 경로별 허용 횟수 (IP 하나당)
    private static final Map<String, Rule> RULES = Map.of(
            "/users/login", new Rule(10, MINUTE),
            "/api/auth/login", new Rule(10, MINUTE),
            "/users/signup", new Rule(5, 10 * MINUTE),
            "/users/find-id", new Rule(5, 10 * MINUTE),
            "/users/reset-password", new Rule(5, 10 * MINUTE),
            "/users/reset-password/code", new Rule(3, 10 * MINUTE),
            "/api/auth/password-find", new Rule(3, 10 * MINUTE),
            "/api/auth/password-verify", new Rule(10, 10 * MINUTE)
    );

    private static final int MAX_TRACKED_KEYS = 50_000;

    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<>();

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !"POST".equalsIgnoreCase(request.getMethod()) || !RULES.containsKey(request.getRequestURI());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        Rule rule = RULES.get(path);
        long now = System.currentTimeMillis();

        if (hits.size() > MAX_TRACKED_KEYS) {
            hits.entrySet().removeIf(e -> isExpired(e.getValue(), now, 10 * MINUTE));
        }

        Deque<Long> times = hits.computeIfAbsent(path + "|" + request.getRemoteAddr(), k -> new ArrayDeque<>());
        long retryAfterSeconds = 0;
        synchronized (times) {
            while (!times.isEmpty() && now - times.peekFirst() >= rule.windowMillis()) {
                times.pollFirst();
            }
            if (times.size() >= rule.maxRequests()) {
                retryAfterSeconds = Math.max(1, (rule.windowMillis() - (now - times.peekFirst())) / 1000);
            } else {
                times.addLast(now);
            }
        }

        if (retryAfterSeconds > 0) {
            response.setStatus(429);
            response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write(
                    "{\"success\":false,\"status\":429,\"message\":\"요청이 너무 많아요. 잠시 후 다시 시도해 주세요.\"}");
            return;
        }
        chain.doFilter(request, response);
    }

    private static boolean isExpired(Deque<Long> times, long now, long window) {
        synchronized (times) {
            Long last = times.peekLast();
            return last == null || now - last >= window;
        }
    }
}
