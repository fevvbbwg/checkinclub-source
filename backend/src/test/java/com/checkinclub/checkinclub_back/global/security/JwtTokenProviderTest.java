package com.checkinclub.checkinclub_back.global.security;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import static org.junit.jupiter.api.Assertions.*;

class JwtTokenProviderTest {
    @Test
    void separatesCalendarStateFromLoginToken() {
        JwtTokenProvider provider = new JwtTokenProvider(null);
        ReflectionTestUtils.setField(provider, "secretKeyPlain", "review-key-only-long-enough-for-jwt-hmac-signature-0123456789");
        ReflectionTestUtils.setField(provider, "validityInMilliseconds", 3600000L);
        provider.init();
        String state = provider.createCalendarState(1L);
        assertFalse(provider.validateToken(state));
        assertEquals(1L, provider.getCalendarStateUserId(state));
        assertNotNull(provider.getCalendarStateNonce(state));
        assertTrue(provider.validateToken(provider.createToken("calendar-connect", 1L, "USER")));
    }
}
