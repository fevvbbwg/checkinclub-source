package com.checkinclub.checkinclub_back.domain.personal.vehicle;

import com.checkinclub.checkinclub_back.domain.ai.coach.Josa;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.List;

/** 차량 꾸미기. 색은 비워 두면 레벨의 기본 색이고, 일부 색은 최장 연속 기록으로 연다 */
@Service
@RequiredArgsConstructor
public class VehicleColorService {

    private final UserRepository userRepository;

    public record Option(String key, String label, int requiredStreak, boolean unlocked) {}

    /** color 가 null 이면 기본 색 */
    public record VehicleStyle(String color, int longestStreak, List<Option> options) {}

    @Transactional(readOnly = true)
    public VehicleStyle get(Long userId) {
        return view(user(userId));
    }

    @Transactional
    public VehicleStyle set(Long userId, String color) {
        User user = user(userId);
        if (color == null || color.isBlank() || "DEFAULT".equalsIgnoreCase(color.trim())) {
            user.setVehicleColor(null);
            return view(user);
        }
        VehicleColor picked;
        try {
            picked = VehicleColor.valueOf(color.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "고를 수 없는 색이에요.");
        }
        if (!picked.unlockedBy(streak(user))) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST,
                    Josa.eun(picked.label()) + " 연속 " + picked.requiredStreak() + "일을 달성하면 열려요.");
        }
        user.setVehicleColor(picked.name());
        return view(user);
    }

    private VehicleStyle view(User user) {
        int streak = streak(user);
        String current = user.getVehicleColor();
        // 예전에 고른 색이 목록에서 빠졌으면 기본 색으로 본다
        boolean known = current != null && Arrays.stream(VehicleColor.values()).anyMatch(c -> c.name().equals(current));
        return new VehicleStyle(known ? current : null, streak, Arrays.stream(VehicleColor.values())
                .map(c -> new Option(c.name(), c.label(), c.requiredStreak(), c.unlockedBy(streak)))
                .toList());
    }

    private static int streak(User user) {
        return user.getLongestStreak() == null ? 0 : user.getLongestStreak();
    }

    private User user(Long userId) {
        return userRepository.findById(userId).orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
    }
}
