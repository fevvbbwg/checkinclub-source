package com.checkinclub.checkinclub_back.global.crypto;

import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class EncryptedStringConverterTest {

    @Test
    void encryptsAndDecryptsRefreshTokenWithAesGcm() {
        String key = Base64.getEncoder().encodeToString(new byte[32]);
        EncryptedStringConverter converter = new EncryptedStringConverter(key);

        String encrypted = converter.convertToDatabaseColumn("refresh-token-value");

        assertTrue(encrypted.startsWith("v1:"));
        assertNotEquals("refresh-token-value", encrypted);
        assertEquals("refresh-token-value", converter.convertToEntityAttribute(encrypted));
    }

    @Test
    void usesRandomIvForEveryEncryption() {
        String key = Base64.getEncoder().encodeToString(new byte[32]);
        EncryptedStringConverter converter = new EncryptedStringConverter(key);

        String first = converter.convertToDatabaseColumn("same-token");
        String second = converter.convertToDatabaseColumn("same-token");

        assertNotEquals(first, second);
    }
}
