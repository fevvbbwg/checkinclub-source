package com.checkinclub.checkinclub_back.domain.ai.brain;

import java.time.LocalDate;
import java.util.List;

/** 근거 후보를 내놓는 곳. 고르는 일은 ContextAssembler 가 한다 */
public interface ContextSource {

    List<EvidenceLine> collect(Long userId, LocalDate today);
}
