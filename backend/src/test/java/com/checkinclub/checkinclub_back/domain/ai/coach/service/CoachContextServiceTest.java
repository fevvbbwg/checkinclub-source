package com.checkinclub.checkinclub_back.domain.ai.coach.service;

import com.checkinclub.checkinclub_back.domain.ai.coach.entity.DailyCondition;
import com.checkinclub.checkinclub_back.domain.ai.coach.entity.UserSituation;
import com.checkinclub.checkinclub_back.domain.ai.coach.enums.CoachStyle;
import com.checkinclub.checkinclub_back.domain.ai.coach.enums.SituationType;
import com.checkinclub.checkinclub_back.domain.ai.coach.repository.DailyConditionRepository;
import com.checkinclub.checkinclub_back.domain.ai.coach.repository.UserSituationRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CoachContextServiceTest {

    @Mock DailyConditionRepository conditions;
    @Mock UserSituationRepository situations;
    @Mock UserRepository users;

    CoachContextService service;
    LocalDate today;

    @BeforeEach
    void setUp() {
        service = new CoachContextService(conditions, situations, users);
        today = service.today();
    }

    @Test
    void 컨디션은_1부터_5까지만_받는다() {
        assertThatThrownBy(() -> service.saveTodayCondition(1L, 0, null)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.saveTodayCondition(1L, 6, null)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.saveTodayCondition(1L, null, null)).isInstanceOf(BusinessException.class);
        verifyNoInteractions(conditions);
    }

    @Test
    void 같은_날_다시_입력하면_새로_만들지_않고_고친다() {
        DailyCondition existing = DailyCondition.builder().userId(1L).date(today).score(4).build();
        when(conditions.findByUserIdAndDate(1L, today)).thenReturn(Optional.of(existing));

        DailyCondition saved = service.saveTodayCondition(1L, 2, "  잠을 못 잤어요 ");

        assertThat(saved.getScore()).isEqualTo(2);
        assertThat(saved.getNote()).isEqualTo("잠을 못 잤어요");
        verify(conditions, never()).save(any());
    }

    @Test
    void 메모는_100자까지만_받는다() {
        assertThatThrownBy(() -> service.saveTodayCondition(1L, 3, "가".repeat(101)))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void 상황_모드는_지난_날짜로_시작하거나_60일을_넘길_수_없다() {
        assertThatThrownBy(() -> service.addSituation(1L, "EXAM", today.minusDays(1), today.plusDays(3), null))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.addSituation(1L, "EXAM", today, today.plusDays(60), null))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.addSituation(1L, "EXAM", today, today.minusDays(1), null))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.addSituation(1L, "SICK", today, today, null))
                .isInstanceOf(BusinessException.class);
        verify(situations, never()).save(any());
    }

    @Test
    void 시작일을_비우면_오늘부터_켠다() {
        when(situations.findByUserIdAndEndDateGreaterThanEqualOrderByStartDateAsc(1L, today)).thenReturn(List.of());
        when(situations.save(any())).thenAnswer(inv -> inv.getArgument(0));

        UserSituation saved = service.addSituation(1L, "exam", null, today.plusDays(59), "기말고사");

        assertThat(saved.getType()).isEqualTo(SituationType.EXAM);
        assertThat(saved.getStartDate()).isEqualTo(today);
        assertThat(saved.isActiveOn(today)).isTrue();
    }

    @Test
    void 진행_중인_상황을_끄면_어제로_끝나_오늘부터_빠진다() {
        UserSituation running = UserSituation.builder().id(5L).userId(1L).type(SituationType.BUSY)
                .startDate(today.minusDays(3)).endDate(today.plusDays(10)).build();
        when(situations.findById(5L)).thenReturn(Optional.of(running));

        service.endSituation(1L, 5L);

        assertThat(running.getEndDate()).isEqualTo(today.minusDays(1));
        assertThat(running.isActiveOn(today)).isFalse();
    }

    @Test
    void 오늘_켠_상황을_바로_끄면_지운다() {
        UserSituation fresh = UserSituation.builder().id(6L).userId(1L).type(SituationType.EXAM)
                .startDate(today).endDate(today.plusDays(5)).build();
        when(situations.findById(6L)).thenReturn(Optional.of(fresh));

        service.endSituation(1L, 6L);

        verify(situations).delete(fresh);
    }

    @Test
    void 남의_상황_모드는_끌_수_없다() {
        UserSituation other = UserSituation.builder().id(5L).userId(2L).type(SituationType.BUSY)
                .startDate(today).endDate(today).build();
        when(situations.findById(5L)).thenReturn(Optional.of(other));

        assertThatThrownBy(() -> service.endSituation(1L, 5L)).isInstanceOf(BusinessException.class);
    }

    @Test
    void 코칭_스타일이_비어_있으면_다정하게로_본다() {
        User user = new User();
        when(users.findById(1L)).thenReturn(Optional.of(user));

        assertThat(service.getStyle(1L)).isEqualTo(CoachStyle.WARM);

        service.setStyle(1L, "data");
        assertThat(user.getCoachStyle()).isEqualTo("DATA");
        assertThat(service.getStyle(1L)).isEqualTo(CoachStyle.DATA);

        assertThatThrownBy(() -> service.setStyle(1L, "ANGRY")).isInstanceOf(BusinessException.class);
    }
}
