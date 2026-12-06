package com.checkinclub.checkinclub_back.domain.ai.coach.retro;

import com.checkinclub.checkinclub_back.domain.ai.coach.service.CoachContextService;
import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryKind;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemorySource;
import com.checkinclub.checkinclub_back.domain.ai.memory.repository.UserMemoryRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class RetroServiceTest {

    private final UserMemoryRepository memories = mock(UserMemoryRepository.class);
    private final CoachContextService coach = mock(CoachContextService.class);
    private final RetroService service = new RetroService(mock(DailyCheckinTaskRepository.class),
            mock(CheckInRepository.class), memories, coach);

    @BeforeEach
    void setUp() {
        when(memories.save(any(UserMemory.class))).thenAnswer(i -> i.getArgument(0));
        when(memories.findByUserIdAndSource(1L, MemorySource.USER_STATED)).thenReturn(List.of());
        when(coach.findOpenSituations(eq(1L), any())).thenReturn(List.of());
    }

    @Test
    void 월요일엔_지난주를_그_밖엔_이번_주를_돌아본다() {
        RetroService.Week mon = RetroService.week(LocalDate.of(2026, 11, 9));
        assertThat(mon.start()).isEqualTo(LocalDate.of(2026, 11, 2));
        assertThat(mon.until()).isEqualTo(LocalDate.of(2026, 11, 15));

        RetroService.Week wed = RetroService.week(LocalDate.of(2026, 11, 11));
        assertThat(wed.start()).isEqualTo(LocalDate.of(2026, 11, 9));
        assertThat(wed.end()).isEqualTo(LocalDate.of(2026, 11, 15));
        assertThat(wed.until()).isEqualTo(LocalDate.of(2026, 11, 22));
        assertThat(RetroService.title(LocalDate.of(2026, 11, 9))).isEqualTo("11월 2주");
    }

    @Test
    void 줄이기를_고르면_회고를_기억하고_다음_주에_바쁜_시기_모드를_켠다() {
        RetroResponse.Result r = service.submit(1L, "출근길 독서", "케이스 스터디", "시간이 부족했어요", "REDUCE");

        ArgumentCaptor<UserMemory> saved = ArgumentCaptor.forClass(UserMemory.class);
        verify(memories).save(saved.capture());
        assertThat(saved.getValue().getKind()).isEqualTo(MemoryKind.RETRO);
        assertThat(saved.getValue().getStatement())
                .isEqualTo("주간 회고: '출근길 독서'는 잘 됐고, '케이스 스터디'는 시간이 부족해서 버거웠어요. 다음 주엔 할 일을 줄이기로 했어요.");
        assertThat(service.submit(1L, null, "3분 명상", null, "KEEP").statement()).startsWith("주간 회고: '3분 명상'은 버거웠어요.");
        verify(coach).addSituation(eq(1L), eq("BUSY"), any(), any(), anyString());
        assertThat(r.situationAdded()).isTrue();
        assertThat(r.lines()).extracting(RetroResponse.Line::label).containsExactly("유지", "줄이기");
    }

    @Test
    void 옮기기는_버거운_할_일이_있어야_한다() {
        assertThatThrownBy(() -> service.submit(1L, null, null, null, "MOVE")).isInstanceOf(BusinessException.class);
        RetroResponse.Result r = service.submit(1L, null, "케이스 스터디", null, "MOVE");
        assertThat(r.lines().get(0).text()).isEqualTo("'케이스 스터디'를 다른 시간으로 · 재설계에서 골라요");
        verify(coach, never()).addSituation(anyLong(), anyString(), any(), any(), anyString());
    }

    @Test
    void 같은_주에_다시_하면_앞의_회고를_바꾼다() {
        LocalDate start = RetroService.week(LocalDate.now(java.time.ZoneId.of("Asia/Seoul"))).start();
        UserMemory old = UserMemory.builder().userId(1L).kind(MemoryKind.RETRO).source(MemorySource.USER_STATED)
                .statement("주간 회고: 예전").evidence(Map.of("periodStart", start.toString())).build();
        when(memories.findByUserIdAndSource(1L, MemorySource.USER_STATED)).thenReturn(List.of(old));

        service.submit(1L, null, null, null, "KEEP");

        verify(memories).delete(old);
    }

    @Test
    void 지난_날에_체크인하지_않은_할_일도_놓친_것으로_센다() {
        LocalDate today = LocalDate.of(2026, 11, 11);
        var pending = com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask.builder()
                .status(com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType.PENDING);
        assertThat(RetroService.missed(pending.taskDate(today.minusDays(1)).build(), today)).isTrue();
        assertThat(RetroService.missed(pending.taskDate(today).build(), today)).isFalse();
    }
}
