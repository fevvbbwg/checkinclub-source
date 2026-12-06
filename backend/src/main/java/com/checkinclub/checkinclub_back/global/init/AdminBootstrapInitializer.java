package com.checkinclub.checkinclub_back.global.init;

import com.checkinclub.checkinclub_back.domain.personal.profile.entity.Profile;
import com.checkinclub.checkinclub_back.domain.personal.profile.repository.ProfileRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.LocalTime;

@Slf4j
@Component
@RequiredArgsConstructor
public class AdminBootstrapInitializer implements ApplicationRunner {

    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${admin.bootstrap.username:admin}")
    private String username;

    @Value("${admin.bootstrap.password:}")
    private String password;

    @Value("${admin.bootstrap.email:admin@checkinclub.local}")
    private String email;

    @Value("${admin.bootstrap.reset-password:false}")
    private boolean resetPassword;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!StringUtils.hasText(password)) {
            log.info("Admin bootstrap skipped. Set ADMIN_BOOTSTRAP_PASSWORD to provision the configured admin account.");
            return;
        }

        User user = userRepository.findByUsername(username).orElse(null);
        if (user != null) {
            if (!"ROLE_ADMIN".equals(user.getRole())) {
                user.setRole("ROLE_ADMIN");
                log.info("Configured bootstrap account '{}' was granted ROLE_ADMIN.", username);
            }
            if (resetPassword) {
                user.setPasswordHash(passwordEncoder.encode(password));
                log.info("Configured bootstrap password was applied to account '{}'.", username);
            } else if ("ROLE_ADMIN".equals(user.getRole())) {
                log.info("Bootstrap admin account '{}' already exists.", username);
            }
            ensureProfile(user);
            return;
        }

        if (userRepository.findByEmail(email).isPresent()) {
            throw new IllegalStateException("Admin bootstrap email is already used by another account: " + email);
        }

        User admin = userRepository.save(User.builder()
                .username(username)
                .email(email)
                .passwordHash(passwordEncoder.encode(password))
                .role("ROLE_ADMIN")
                .status("ACTIVE")
                .nickname("관리자")
                .energy(100)
                .vehicleLevel(1)
                .vehicleName("starter cart")
                .totalDistance(0L)
                .currentStreak(0)
                .longestStreak(0)
                .consecutiveFailures(0)
                .recoveryMode(false)
                .aiAnalysisScore(BigDecimal.valueOf(1.00))
                .morningBriefingTime(LocalTime.of(9, 0))
                .build());
        ensureProfile(admin);
        log.info("Bootstrap admin account '{}' was created.", username);
    }

    private void ensureProfile(User user) {
        if (profileRepository.findByMemberId(user.getId()).isEmpty()) {
            profileRepository.save(Profile.builder()
                    .memberId(user.getId())
                    .userHandle("@" + user.getUsername())
                    .vehicleLevel(1)
                    .vehicleName("starter cart")
                    .currentXp(0)
                    .maxXp(100)
                    .currentStreak(0)
                    .completedCheckinsCount(0)
                    .totalDistance(0)
                    .build());
        }
    }
}
