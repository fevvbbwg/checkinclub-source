package com.checkinclub.checkinclub_back.domain.personal.calendar.entity;

import com.checkinclub.checkinclub_back.global.crypto.EncryptedStringConverter;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "calendar_oauth_request")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CalendarOAuthRequest {
    @Id
    @Column(length = 36)
    private String nonce;
    @Column(nullable = false)
    private Long userId;
    @Convert(converter = EncryptedStringConverter.class)
    @Column(nullable = false, columnDefinition = "TEXT")
    private String codeVerifier;
    @Column(nullable = false)
    private Instant expiresAt;
    private boolean allowWrites;
}
