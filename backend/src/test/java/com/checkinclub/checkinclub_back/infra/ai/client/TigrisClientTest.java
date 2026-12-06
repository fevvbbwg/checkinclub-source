package com.checkinclub.checkinclub_back.infra.ai.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class TigrisClientTest {

    private final AtomicReference<String> requestPath = new AtomicReference<>();
    private final AtomicReference<String> requestKey = new AtomicReference<>();
    private final AtomicReference<String> requestBody = new AtomicReference<>();

    private HttpServer server;
    private TigrisClient client;
    private int responseStatus = 200;
    private String responseBody;

    @BeforeEach
    void setUp() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            requestPath.set(exchange.getRequestURI().getPath());
            requestKey.set(exchange.getRequestHeaders().getFirst("x-api-key"));
            requestBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] bytes = responseBody.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(responseStatus, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();

        client = new TigrisClient();
        ReflectionTestUtils.setField(client, "apiKey", "test-key");
        ReflectionTestUtils.setField(client, "apiUrl", "http://127.0.0.1:" + server.getAddress().getPort() + "/gateway");
        ReflectionTestUtils.setField(client, "model", "gpt-6-sol");
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    @Test
    void chat_sendsDocumentedRequestAndReadsChoice() throws Exception {
        responseBody = completion("안녕하세요");

        String text = client.chat("인사해줘", 0.75);

        assertThat(text).isEqualTo("안녕하세요");
        assertThat(requestPath.get()).isEqualTo("/gateway/ai/chatgpt/completions");
        assertThat(requestKey.get()).isEqualTo("test-key");
        JsonNode body = new ObjectMapper().readTree(requestBody.get());
        assertThat(body.path("model").asText()).isEqualTo("gpt-6-sol");
        assertThat(body.path("stream").asBoolean(true)).isFalse();
        assertThat(body.path("messages").path(0).path("content").asText()).isEqualTo("인사해줘");
        assertThat(body.path("temperature").asDouble()).isEqualTo(0.75);
        assertThat(body.has("response_format")).isFalse();
        assertThat(body.has("max_tokens")).isFalse();
    }

    @Test
    void chatJson_requestsJsonAndStripsCodeFence() throws Exception {
        responseBody = completion("```json\\n{\\\"a\\\":1}\\n```");

        assertThat(client.chatJson("JSON으로", 0.2)).isEqualTo("{\"a\":1}");
        JsonNode body = new ObjectMapper().readTree(requestBody.get());
        assertThat(body.path("response_format").path("type").asText()).isEqualTo("json_object");
        assertThat(body.path("temperature").asDouble()).isEqualTo(0.2);
    }

    @Test
    void chatJson_rejectsNonJsonText() {
        responseBody = completion("죄송합니다");

        assertThatThrownBy(() -> client.chatJson("JSON으로", 0.2)).isInstanceOf(Exception.class);
    }

    @Test
    void chat_reportsGatewayErrorWithRequestId() {
        responseStatus = 401;
        responseBody = "{\"code\":\"AUTH_1001\",\"error\":\"유효한 API Key가 필요합니다.\",\"request_id\":\"req_1\"}";

        assertThatThrownBy(() -> client.chat("인사해줘", 0.75))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("AUTH_1001")
                .hasMessageContaining("req_1");
    }

    @Test
    void isConfigured_falseWhenKeyBlank() {
        ReflectionTestUtils.setField(client, "apiKey", "");

        assertThat(client.isConfigured()).isFalse();
    }

    private String completion(String content) {
        return "{\"choices\":[{\"message\":{\"content\":\"" + content + "\"}}]}";
    }
}
