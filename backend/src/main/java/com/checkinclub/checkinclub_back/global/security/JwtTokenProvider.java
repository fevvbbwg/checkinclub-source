package com.checkinclub.checkinclub_back.global.security;


import com.checkinclub.checkinclub_back.domain.personal.user.service.CustomUserDetailsService;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;
import org.springframework.security.core.Authentication;

import java.security.Key;
import java.util.Date;
import java.util.UUID;
@Slf4j
@Component
public class JwtTokenProvider {

    private static final String CALENDAR_AUDIENCE = "calendar-connect";
    private static final long CALENDAR_STATE_VALIDITY_MS = 10 * 60 * 1000L;

    @Value("${jwt.secret}")
    private String secretKeyPlain;

    @Value("${jwt.expiration-ms}")
    private long validityInMilliseconds;

    private final CustomUserDetailsService userDetailsService;
    private Key key;

    public JwtTokenProvider(CustomUserDetailsService userDetailsService) {
        this.userDetailsService = userDetailsService;
    }

    @PostConstruct
    protected void init() {
        this.key = Keys.hmacShaKeyFor(secretKeyPlain.getBytes());
    }

    public String createToken(String username, Long userId, String role) {
        Claims claims = Jwts.claims();
        claims.put("userId", userId);
        claims.put("role", role);

        Date now = new Date();
        Date validity = new Date(now.getTime() + this.validityInMilliseconds);


        return Jwts.builder()
                .setSubject(username)
                .claim("userId", userId)
                .claim("role", role)
                .setIssuedAt(now)
                .setExpiration(validity)
                .signWith(key)
                .compact();
    }

    public Authentication getAuthentication(String token) {
        String username = getUsername(token);

        UserDetails userDetails =
                userDetailsService.loadUserByUsername(username);

        return new UsernamePasswordAuthenticationToken(
                userDetails,
                null,
                userDetails.getAuthorities()
        );
    }

    public String getUsername(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(key).build()
                .parseClaimsJws(token)
                .getBody()
                .getSubject();
    }

    public boolean validateToken(String token) {
        try {
            Claims claims = Jwts.parserBuilder()
                    .setSigningKey(key).build()
                    .parseClaimsJws(token).getBody();
            return !CALENDAR_AUDIENCE.equals(claims.getAudience())
                    && !"calendar-state".equals(claims.get("tokenUse"));
        } catch (JwtException | IllegalArgumentException e) {
            log.warn("Invalid JWT token: {}", e.getMessage());
        }
        return false;
    }
    public Long getUserId(String token) {
        return ((Number) Jwts.parserBuilder()
                .setSigningKey(key).build()
                .parseClaimsJws(token)
                .getBody()
                .get("userId")).longValue();
    }

    public String createCalendarState(Long userId) {
        Date now = new Date();
        return Jwts.builder()
                .setSubject(CALENDAR_AUDIENCE)
                .setAudience(CALENDAR_AUDIENCE)
                .claim("tokenUse", "calendar-state")
                .setId(UUID.randomUUID().toString())
                .claim("userId", userId)
                .setIssuedAt(now)
                .setExpiration(new Date(now.getTime() + CALENDAR_STATE_VALIDITY_MS))
                .signWith(key)
                .compact();
    }

    public Long getCalendarStateUserId(String state) {
        Claims claims = Jwts.parserBuilder()
                .requireAudience(CALENDAR_AUDIENCE)
                .requireSubject(CALENDAR_AUDIENCE)
                .setSigningKey(key)
                .build()
                .parseClaimsJws(state)
                .getBody();
        Object userId = claims.get("userId");
        if (!(userId instanceof Number number)) {
            throw new IllegalArgumentException("캘린더 연결 state에 사용자 정보가 없습니다.");
        }
        return number.longValue();
    }

    public String getCalendarStateNonce(String state) {
        return Jwts.parserBuilder().requireAudience(CALENDAR_AUDIENCE)
                .requireSubject(CALENDAR_AUDIENCE).setSigningKey(key).build()
                .parseClaimsJws(state).getBody().getId();
    }
}
