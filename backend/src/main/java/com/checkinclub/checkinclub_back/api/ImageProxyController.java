package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.test.MinioService;
import io.minio.errors.ErrorResponseException;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * MinIO 이미지를 서버가 대신 내려준다. MinIO 포트(9000)를 외부에 열지 않기 위한 것.
 * 운영에서는 MINIO_PUBLIC_ENDPOINT=http://<VM_IP>:8082/images 로 두면
 * 업로드 URL이 /images/{bucket}/{uuid}.{확장자} 형태가 되어 이 컨트롤러로 들어온다.
 */
@RestController
@RequiredArgsConstructor
@ConditionalOnProperty(name = "file.storage", havingValue = "minio", matchIfMissing = true)
public class ImageProxyController {

    // 업로드 때 만드는 이름(UUID.확장자)만 허용한다. 경로 이동(../)이나 다른 객체 접근을 막음
    private static final Pattern OBJECT_NAME =
            Pattern.compile("^[0-9a-fA-F-]{36}\\.(jpg|jpeg|png|webp|gif|heic)$");

    private final MinioService minioService;

    @GetMapping("/images/{bucket}/{fileName:.+}")
    public ResponseEntity<InputStreamResource> image(@PathVariable String bucket, @PathVariable String fileName) {
        if (!minioService.bucketName().equals(bucket) || !OBJECT_NAME.matcher(fileName).matches()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        String ext = fileName.substring(fileName.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        try {
            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(MinioService.IMAGE_TYPES.get(ext)))
                    .cacheControl(CacheControl.maxAge(Duration.ofDays(7)).cachePublic())
                    .header("X-Content-Type-Options", "nosniff")
                    .body(new InputStreamResource(minioService.download(fileName)));
        } catch (ErrorResponseException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "이미지를 불러오지 못했어요.");
        }
    }
}
