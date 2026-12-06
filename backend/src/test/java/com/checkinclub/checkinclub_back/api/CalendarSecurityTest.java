package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.calendar.service.*;
import com.checkinclub.checkinclub_back.domain.test.MinioSecurityConfig;
import com.checkinclub.checkinclub_back.global.config.SecurityConfig;
import com.checkinclub.checkinclub_back.global.security.*;
import com.checkinclub.checkinclub_back.service.CustomOAuth2UserService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.test.web.servlet.MockMvc;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(CalendarController.class)
@ContextConfiguration(classes = {CalendarController.class, SecurityConfig.class, MinioSecurityConfig.class})
class CalendarSecurityTest {
    @Autowired MockMvc mvc;
    @MockBean JwtTokenProvider tokens;
    @MockBean CustomOAuth2UserService oauthUsers;
    @MockBean OAuth2SuccessHandler oauthSuccess;
    @MockBean CalendarConnectService connect;
    @MockBean CalendarSyncService sync;
    @MockBean CalendarPersistenceService persistence;
    @MockBean CalendarScheduleService schedules;

    @Test void anonymousCalendarStatusReturnsUnauthorizedInsteadOfLoginRedirect() throws Exception {
        mvc.perform(get("/calendar/status")).andExpect(status().isUnauthorized());
        verifyNoInteractions(connect);
    }
    @Test void calendarStateCannotAuthorizeSettingsChanges() throws Exception {
        when(tokens.validateToken("calendar-state")).thenReturn(false);
        mvc.perform(patch("/calendar/settings").header("Authorization", "Bearer calendar-state")
                .contentType("application/json").content("{\"autoRegisterEnabled\":true}"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(persistence);
        verify(tokens, never()).getAuthentication(anyString());
    }
    @Test void oauthCallbackRemainsPublic() throws Exception {
        when(connect.getAppRedirectUri()).thenReturn("checkinclubfrontapp://calendar");
        mvc.perform(get("/calendar/oauth/callback").param("error", "access_denied"))
                .andExpect(status().isFound())
                .andExpect(header().string("Location", "checkinclubfrontapp://calendar?connected=false&result=oauth_denied"));
    }
}
