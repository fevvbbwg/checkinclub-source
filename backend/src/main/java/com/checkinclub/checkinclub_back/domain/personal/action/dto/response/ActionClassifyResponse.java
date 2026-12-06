package com.checkinclub.checkinclub_back.domain.personal.action.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class ActionClassifyResponse {
    private List<Item> items;

    @Getter
    @Builder
    public static class Item {
        private String title;
        private String kind;
        private String verificationMethod;
        private String verificationGuide;
        private String milestoneName;
    }
}
