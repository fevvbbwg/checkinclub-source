package com.checkinclub.checkinclub_back.domain.personal.vehicle;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class VehicleColorServiceTest {

    private final UserRepository users = mock(UserRepository.class);
    private final VehicleColorService service = new VehicleColorService(users);

    private User user(int longestStreak) {
        User u = User.builder().id(1L).build();
        u.setLongestStreak(longestStreak);
        when(users.findById(1L)).thenReturn(Optional.of(u));
        return u;
    }

    @Test
    void 기본_색은_바로_고르고_비우면_레벨_색으로_돌아간다() {
        User u = user(3);

        assertThat(service.set(1L, "coral").color()).isEqualTo("CORAL");
        assertThat(u.getVehicleColor()).isEqualTo("CORAL");
        assertThat(service.set(1L, "DEFAULT").color()).isNull();
        assertThat(u.getVehicleColor()).isNull();
    }

    @Test
    void 민트와_퍼플은_연속_30일부터_열린다() {
        user(23);
        assertThatThrownBy(() -> service.set(1L, "MINT"))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("민트는 연속 30일");
        assertThat(service.get(1L).options()).filteredOn(VehicleColorService.Option::unlocked)
                .extracting(VehicleColorService.Option::key).containsExactly("CORAL", "BLUE", "BLACK", "SUNSET");

        user(30);
        assertThat(service.set(1L, "PURPLE").color()).isEqualTo("PURPLE");
    }

    @Test
    void 없는_색은_막는다() {
        user(0);
        assertThatThrownBy(() -> service.set(1L, "GOLD")).isInstanceOf(BusinessException.class);
    }
}
