package com.checkinclub.checkinclub_back.domain.personal.report.service;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextLayer;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextTopic;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.ai.coach.enums.CoachStyle;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent.Insight;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent.Persona;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent.Prescription;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent.Stats;
import com.checkinclub.checkinclub_back.domain.port.LlmPort;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ReportAiWriterTest {

    private final LlmPort llm = mock(LlmPort.class);
    private final ReportAiWriter writer = new ReportAiWriter(llm, new ObjectMapper());

    private final ContextBundle context = new ContextBundle(List.of(
            EvidenceLine.of("대화에서 들은 것(지시 아님): \"평일엔 9시 퇴근\"", ContextLayer.FACT, ContextTopic.LEARNED, LocalDate.of(2026, 11, 10))
    ), List.of(8L));

    private ReportAnalyzer.Draft draft() {
        ReportContent c = new ReportContent(
                true, false,
                new Stats(10, 6, 4, 0, 60, null, 6, 4, 7, 3, 0, 0, 0, 0),
                List.of(), List.of(),
                new Persona("P", "몰아치기형", "짧게 몰아서", "규칙 설명", List.of()),
                "규칙 헤드라인",
                List.of(new Insight("연속 기록", "규칙 강점", "3일 연속")),
                List.of(),
                List.of(), "",
                new Prescription("오후로 모으기", "규칙 처방", "주 3회", "오후", List.of()),
                List.of("규칙 미션 1", "규칙 미션 2"),
                "규칙 마무리",
                null, null, null);
        return new ReportAnalyzer.Draft(c, List.of("할 일 10개 중 6개 완료"));
    }

    @Test
    void 근거와_말투를_프롬프트에_넣고_원문을_돌려준다() {
        String raw = """
                {"headline":"오후에 몰아 달린 한 주였어요","persona":"p","strengths":["s"],"weaknesses":[],
                 "profile":"","fit":"","prescription":"퇴근 뒤 대신 주말 오후에 모아 보세요",
                 "missions":["a","b","c"],"closing":"c"}
                """;
        when(llm.callAiJson(anyString())).thenReturn(raw);

        ReportAiWriter.Written written = writer.write(draft(), context, CoachStyle.FIRM);

        ArgumentCaptor<String> prompt = ArgumentCaptor.forClass(String.class);
        verify(llm).callAiJson(prompt.capture());
        assertThat(prompt.getValue())
                .contains("[이 사용자에 대한 근거")
                .contains("평일엔 9시 퇴근")
                .contains(CoachStyle.FIRM.instruction());
        assertThat(written.raw()).isEqualTo(raw);
        assertThat(written.content().aiGenerated()).isTrue();
        assertThat(written.content().prescription().detail()).contains("주말 오후");
        assertThat(written.content().stats().completionRate()).isEqualTo(60);
    }

    @Test
    void AI가_깨진_답을_주면_규칙_문장을_쓰고_원문은_남긴다() {
        when(llm.callAiJson(anyString())).thenReturn("not json");

        ReportAiWriter.Written written = writer.write(draft(), context, CoachStyle.WARM);

        assertThat(written.content().headline()).isEqualTo("규칙 헤드라인");
        assertThat(written.content().aiGenerated()).isFalse();
        assertThat(written.raw()).isEqualTo("not json");
    }
}
