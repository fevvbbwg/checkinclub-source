package com.checkinclub.checkinclub_back.domain.personal.checkin.dto;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FileUploadResponse {
    private String imageUrl;
    private String originalFilename;
    private String storedFilename;
    private Long size;
}