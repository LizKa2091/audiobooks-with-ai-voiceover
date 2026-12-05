import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

import requests

from app.services import tts


class SpeechSynthesisTests(unittest.TestCase):
    def setUp(self):
        self.settings = SimpleNamespace(
            tts_provider="yandex",
            tts_max_chars=8000,
            yandex_api_key="test-key",
            yandex_folder_id="test-folder",
            yandex_voice="filipp",
        )
        self.enterContext(patch.object(tts, "get_settings", return_value=self.settings))
        self.post = self.enterContext(patch.object(tts.requests, "post"))

    def test_sends_chunks_to_speechkit_and_combines_the_audio(self):
        self.post.side_effect = [Mock(content=b"part1"), Mock(content=b"part2")]
        with patch.object(tts, "YANDEX_CHUNK_SIZE", 6):
            self.assertEqual(tts.synthesize_speech("Привет мир"), b"part1part2")

        self.assertEqual(
            [request.kwargs["data"]["text"] for request in self.post.call_args_list],
            ["Привет", "мир"],
        )
        self.assertEqual(self.post.call_args.args, (tts.YANDEX_TTS_URL,))
        self.assertEqual(self.post.call_args.kwargs["headers"], {"Authorization": "Api-Key test-key"})
        self.assertEqual(
            self.post.call_args.kwargs["data"],
            {"text": "мир", "lang": "ru-RU", "voice": "filipp", "format": "mp3", "folderId": "test-folder"},
        )

    def test_reports_missing_credentials_without_a_network_request(self):
        self.settings.yandex_api_key = ""
        with self.assertRaisesRegex(RuntimeError, "YANDEX_API_KEY"):
            tts.synthesize_speech("Привет")
        self.post.assert_not_called()

    def test_rejects_blank_text_without_a_network_request(self):
        with self.assertRaisesRegex(RuntimeError, "Пустой текст"):
            tts.synthesize_speech("  \n  ")
        self.post.assert_not_called()

    def test_rejects_an_empty_audio_response(self):
        self.post.return_value.content = b""
        with self.assertRaisesRegex(RuntimeError, "пустой аудиопоток"):
            tts.synthesize_speech("Привет")

    def test_turns_an_http_error_into_a_synthesis_error(self):
        self.post.return_value.raise_for_status.side_effect = requests.HTTPError("403")
        with self.assertLogs(tts.logger, level="ERROR"), self.assertRaisesRegex(RuntimeError, "Ошибка синтеза"):
            tts.synthesize_speech("Привет")

    def test_mock_mode_skips_speechkit(self):
        self.settings.tts_provider = "mock"
        with patch.object(tts, "_mock_mp3_bytes", return_value=b"mock audio") as mock_audio:
            self.assertEqual(tts.synthesize_speech("Короткий текст"), b"mock audio")
        mock_audio.assert_called_once_with(3.0)
        self.post.assert_not_called()
