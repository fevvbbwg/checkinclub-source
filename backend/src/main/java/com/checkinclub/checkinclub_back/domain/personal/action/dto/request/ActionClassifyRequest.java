package com.checkinclub.checkinclub_back.domain.personal.action.dto.request;

import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class ActionClassifyRequest {
    private String goalTitle;
    private List<String> titles;
}
