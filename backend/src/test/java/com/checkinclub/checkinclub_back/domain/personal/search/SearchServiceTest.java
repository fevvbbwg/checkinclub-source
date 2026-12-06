package com.checkinclub.checkinclub_back.domain.personal.search;

import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.report.repository.PersonalReportRepository;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.repository.CrewMemberRepository;
import com.checkinclub.checkinclub_back.domain.social.crew.entity.Crew;
import com.checkinclub.checkinclub_back.domain.social.crew.repository.CrewRepository;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class SearchServiceTest {

    private final GoalRepository goals = mock(GoalRepository.class);
    private final CheckInRepository checkins = mock(CheckInRepository.class);
    private final CrewRepository crews = mock(CrewRepository.class);
    private final SearchService service = new SearchService(goals, mock(ActionRepository.class), checkins,
            mock(PersonalReportRepository.class), mock(CrewMemberRepository.class), crews);

    @Test
    void 빈_검색어는_아무것도_찾지_않는다() {
        assertThat(service.search(1L, "   ").goals()).isEmpty();
        verifyNoInteractions(goals, checkins);
    }

    @Test
    void 지운_목표와_비공개_크루는_빼고_대소문자를_가리지_않는다() {
        Goal active = Goal.builder().id(1L).title("TOEIC 850점").status(GoalStatus.GOAL_ACTIVE)
                .targetDate(LocalDate.now().plusDays(37)).build();
        Goal deleted = Goal.builder().id(2L).title("toeic 예전 목표").status(GoalStatus.DELETED).build();
        when(goals.findByUserIdOrderByCreatedAtDesc(1L)).thenReturn(List.of(deleted, active));
        when(checkins.searchMine(eq(1L), anyString(), any(Pageable.class))).thenReturn(List.of());
        Crew open = Crew.builder().id(10L).name("토익 크루").isPublic(true).build();
        Crew closed = Crew.builder().id(11L).name("토익 비밀 크루").isPublic(false).build();
        when(crews.findByNameContaining(eq("toeic"), any(Pageable.class))).thenReturn(new PageImpl<>(List.of(open, closed)));

        SearchResponse r = service.search(1L, "  toeic ");

        assertThat(r.q()).isEqualTo("toeic");
        assertThat(r.goals()).extracting(SearchResponse.Item::id).containsExactly(1L);
        assertThat(r.goals().get(0).sub()).startsWith("D-");
        assertThat(r.crews()).extracting(SearchResponse.Item::id).containsExactly(10L);
    }

    @Test
    void LIKE_와일드카드는_글자로_찾는다() {
        assertThat(SearchService.escape("100%_a\\b")).isEqualTo("100\\%\\_a\\\\b");
        assertThat(SearchService.normalize("a".repeat(80))).hasSize(SearchService.QUERY_MAX);
    }
}
