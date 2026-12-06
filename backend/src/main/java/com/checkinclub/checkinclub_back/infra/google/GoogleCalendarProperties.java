package com.checkinclub.checkinclub_back.infra.google;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "google.calendar")
public class GoogleCalendarProperties {

    private String clientId;
    private String clientSecret;
    private String redirectUri = "http://localhost:8082/calendar/oauth/callback";
    private String appRedirectUri = "exp://localhost:8081/calendar";
    private String authorizationUri = "https://accounts.google.com/o/oauth2/v2/auth";
    private String tokenUri = "https://oauth2.googleapis.com/token";
    private String revokeUri = "https://oauth2.googleapis.com/revoke";
    private String userInfoUri = "https://openidconnect.googleapis.com/v1/userinfo";
    private String freeBusyUri = "https://www.googleapis.com/calendar/v3/freeBusy";
    private String calendarsUri = "https://www.googleapis.com/calendar/v3/calendars";

    public boolean isConfigured() {
        return clientId != null && !clientId.isBlank()
                && clientSecret != null && !clientSecret.isBlank()
                && redirectUri != null && !redirectUri.isBlank();
    }
}
