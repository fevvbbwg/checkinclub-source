package com.checkinclub.checkinclub_back.domain.test;

import org.springframework.context.annotation.Profile;
import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
// 업로드 테스트용: 운영(prod)에서는 등록하지 않는다.
@Profile("!prod")
@RequestMapping("/api/test")
@RequiredArgsConstructor
public class MinioTestController {

    // 같은 폴더(패키지)라 import 없어도 잘 찾을 겁니다!
    private final MinioService minioService;

    @Operation(summary = "MinIO 사진 업로드 테스트")
    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public String uploadTest(@RequestPart("file") MultipartFile file) {
        return minioService.uploadFile(file);
    }
}