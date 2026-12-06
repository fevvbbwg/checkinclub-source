package com.checkinclub.checkinclub_back.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Service
@RequiredArgsConstructor
public class MailService {

    private final JavaMailSender mailSender;

    private static final long CODE_TTL_MILLIS = 5 * 60_000L;
    private static final int MAX_VERIFY_ATTEMPTS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    private record PendingCode(String code, long expiresAt, AtomicInteger attempts) {}

    // 인증번호 임시 저장 (이메일 → 번호, 만료 시각, 틀린 횟수). 5분 뒤 만료되고 한 번 맞히면 지운다.
    private final ConcurrentHashMap<String, PendingCode> verificationCodes = new ConcurrentHashMap<>();

    // 6자리 난수 생성 (예측할 수 없도록 SecureRandom 사용)
    public String generateCode() {
        return String.format("%06d", RANDOM.nextInt(1_000_000));
    }

    // 메일 발송
    public void sendVerificationEmail(String toEmail, String code) throws MessagingException {
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

        helper.setTo(toEmail);
        helper.setSubject("[Check-In-Club] 비밀번호 재설정 인증번호");
        helper.setText("인증번호는 <b>" + code + "</b> 입니다. 5분 내에 입력해주세요.", true);

        mailSender.send(message);
        long now = System.currentTimeMillis();
        verificationCodes.values().removeIf(p -> p.expiresAt() < now);
        verificationCodes.put(toEmail, new PendingCode(code, now + CODE_TTL_MILLIS, new AtomicInteger()));
    }

    // 번호 검증: 만료됐거나 5번 넘게 틀리면 무효
    public boolean verifyCode(String email, String code) {
        if (email == null || code == null) {
            return false;
        }
        PendingCode pending = verificationCodes.get(email);
        if (pending == null || pending.expiresAt() < System.currentTimeMillis()) {
            verificationCodes.remove(email);
            return false;
        }
        if (pending.attempts().incrementAndGet() > MAX_VERIFY_ATTEMPTS) {
            verificationCodes.remove(email);
            return false;
        }
        boolean matched = MessageDigest.isEqual(
                pending.code().getBytes(StandardCharsets.UTF_8), code.getBytes(StandardCharsets.UTF_8));
        if (matched) {
            verificationCodes.remove(email);
        }
        return matched;
    }
}
