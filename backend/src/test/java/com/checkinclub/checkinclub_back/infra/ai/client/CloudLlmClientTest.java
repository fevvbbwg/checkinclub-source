package com.checkinclub.checkinclub_back.infra.ai.client;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CloudLlmClientTest {

    @Mock TigrisClient tigrisClient;
    @Mock GroqClient groqClient;
    @InjectMocks CloudLlmClient client;

    @Test
    void chat_usesTigrisFirst() throws Exception {
        when(tigrisClient.isConfigured()).thenReturn(true);
        when(tigrisClient.chat("p", 0.75)).thenReturn("tigris");

        assertThat(client.chat("p", 0.75)).isEqualTo("tigris");
        verifyNoInteractions(groqClient);
    }

    @Test
    void chat_fallsBackToGroqOnFailure() throws Exception {
        when(tigrisClient.isConfigured()).thenReturn(true);
        when(tigrisClient.chat("p", 0.75)).thenThrow(new IllegalStateException("down"));
        when(groqClient.chat("p", 0.75)).thenReturn("groq");

        assertThat(client.chat("p", 0.75)).isEqualTo("groq");
    }

    @Test
    void chatJson_skipsTigrisWithoutKey() throws Exception {
        when(tigrisClient.isConfigured()).thenReturn(false);
        when(groqClient.chatJson("p", 0.2)).thenReturn("{}");

        assertThat(client.chatJson("p", 0.2)).isEqualTo("{}");
        verify(tigrisClient).isConfigured();
    }

    @Test
    void chatJson_throwsWhenBothFailSoCallerCanUseLocalModel() throws Exception {
        when(tigrisClient.isConfigured()).thenReturn(true);
        when(tigrisClient.chatJson("p", 0.2)).thenThrow(new IllegalStateException("down"));
        when(groqClient.chatJson("p", 0.2)).thenThrow(new IllegalStateException("limit"));

        assertThatThrownBy(() -> client.chatJson("p", 0.2)).hasMessage("limit");
    }
}
