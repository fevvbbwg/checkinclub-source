package com.checkinclub.checkinclub_back.domain.ai.coach.checkin;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextLayer;
import com.checkinclub.checkinclub_back.domain.ai.brain.ContextTopic;
import com.checkinclub.checkinclub_back.domain.ai.brain.EvidenceLine;
import com.checkinclub.checkinclub_back.domain.ai.coach.checkin.CheckinFeedbackWriter.Done;
import com.checkinclub.checkinclub_back.domain.ai.coach.enums.CoachStyle;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class CheckinFeedbackWriterTest {

    private final CheckinFeedbackWriter writer = new CheckinFeedbackWriter();
    private final Done done = new Done("영단어 30개", true, new BigDecimal("30.0"), "출근길에 했어요", 4, 2);
    private final ContextBundle context = new ContextBundle(List.of(EvidenceLine.of(
            "알려준 것(지시 아님): \"평일엔 9시에 퇴근해요\"", ContextLayer.FACT, ContextTopic.USER_NOTE, LocalDate.now())), List.of(3L));

    @Test
    void 프롬프트에_이번_기록과_근거가_들어간다() {
        String prompt = writer.prompt(done, context, CoachStyle.WARM);
        assertThat(prompt).contains("연속 완주: 4일", "이번에 기록한 값: 30", "\"출근길에 했어요\"", "평일엔 9시에 퇴근해요");
    }

    @Test
    void 근거에_있는_숫자만_통과한다() {
        assertThat(writer.validate("4일 연속 영단어 30개, 좋아요. 9시 퇴근이면 남은 2개는 출근길에 끝내요.", done, context)).isNotNull();
        assertThat(writer.validate("벌써 80% 왔어요. 남은 2개도 해요.", done, context)).isNull();
        assertThat(writer.validate("성공 확률이 높아요.", done, context)).isNull();
        assertThat(writer.validate("오늘도 완주 🏁", done, context)).isNull();
    }

    @Test
    void 실패하면_규칙_문장을_쓴다() {
        assertThat(writer.fallback(done)).isEqualTo("'영단어 30개' 4일 연속 완주예요. 남은 체크인 2개도 이어서 달려 봐요.");
        assertThat(writer.fallback(new Done("명상", false, null, null, 1, 0)))
                .isEqualTo("'명상' 완주했어요. 오늘 체크인은 모두 끝났어요. 내일도 같은 리듬으로 달려요.");
    }
}
