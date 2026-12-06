package com.checkinclub.checkinclub_back.global.crypto;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;

@Converter
@Component
public class EncryptedStringConverter implements AttributeConverter<String, String> {

    private static final String KEY_ENV = "GOOGLE_CALENDAR_TOKEN_ENCRYPTION_KEY";
    private static final String VERSION_PREFIX = "v1:";
    private static final int IV_LENGTH = 12;
    private static final int TAG_LENGTH_BITS = 128;

    private final SecureRandom secureRandom = new SecureRandom();
    private final byte[] configuredKey;

    public EncryptedStringConverter() {
        this(System.getenv(KEY_ENV));
    }

    @Autowired
    public EncryptedStringConverter(@Value("${google.calendar.token-encryption-key:}") String encodedKey) {
        this.configuredKey = decodeKey(encodedKey);
    }

    public static boolean isKeyConfigured() {
        return decodeKey(System.getenv(KEY_ENV)) != null;
    }
    public boolean isConfigured() { return configuredKey != null; }

    @Override
    public String convertToDatabaseColumn(String attribute) {
        if (attribute == null) {
            return null;
        }

        try {
            byte[] iv = new byte[IV_LENGTH];
            secureRandom.nextBytes(iv);

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key(), new GCMParameterSpec(TAG_LENGTH_BITS, iv));
            byte[] encrypted = cipher.doFinal(attribute.getBytes(StandardCharsets.UTF_8));

            byte[] payload = ByteBuffer.allocate(iv.length + encrypted.length)
                    .put(iv)
                    .put(encrypted)
                    .array();
            return VERSION_PREFIX + Base64.getEncoder().encodeToString(payload);
        } catch (Exception e) {
            throw new IllegalStateException("캘린더 토큰 암호화에 실패했습니다.", e);
        }
    }

    @Override
    public String convertToEntityAttribute(String databaseValue) {
        if (databaseValue == null) {
            return null;
        }
        if (!databaseValue.startsWith(VERSION_PREFIX)) {
            throw new IllegalStateException("지원하지 않는 캘린더 토큰 암호문 형식입니다.");
        }

        try {
            byte[] payload = Base64.getDecoder().decode(databaseValue.substring(VERSION_PREFIX.length()));
            if (payload.length <= IV_LENGTH) {
                throw new IllegalArgumentException("암호문 길이가 올바르지 않습니다.");
            }

            byte[] iv = new byte[IV_LENGTH];
            byte[] encrypted = new byte[payload.length - IV_LENGTH];
            System.arraycopy(payload, 0, iv, 0, IV_LENGTH);
            System.arraycopy(payload, IV_LENGTH, encrypted, 0, encrypted.length);

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(TAG_LENGTH_BITS, iv));
            return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new IllegalStateException("캘린더 토큰 복호화에 실패했습니다.", e);
        }
    }

    private SecretKeySpec key() {
        if (configuredKey == null) {
            throw new IllegalStateException(KEY_ENV + " 환경변수가 설정되지 않았습니다.");
        }
        return new SecretKeySpec(configuredKey, "AES");
    }

    private static byte[] decodeKey(String encodedKey) {
        if (encodedKey == null || encodedKey.isBlank()) {
            return null;
        }

        try {
            byte[] key = Base64.getDecoder().decode(encodedKey);
            if (key.length != 32) {
                throw new IllegalArgumentException(KEY_ENV + "는 Base64로 인코딩한 32바이트 키여야 합니다.");
            }
            return key;
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException(KEY_ENV + " 형식이 올바르지 않습니다.", e);
        }
    }
}
