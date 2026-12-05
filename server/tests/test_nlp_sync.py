import unittest
from uuid import UUID

from app.services.nlp_sync import build_sync_document


BOOK_ID = UUID("12345678-1234-5678-1234-567812345678")


class SyncDocumentTests(unittest.TestCase):
    def test_builds_contiguous_word_timings_weighted_by_word_length(self):
        document = build_sync_document(
            BOOK_ID,
            6.0,
            [
                {"text": "Я иду", "words": ["Я", "иду"]},
                {"text": "Домой", "words": ["Домой"]},
            ],
        )

        self.assertEqual(document["bookId"], str(BOOK_ID))
        self.assertEqual(document["language"], "ru")
        self.assertEqual([block["order"] for block in document["sentences"]], [0, 1])
        words = [word for block in document["sentences"] for word in block["words"]]
        self.assertEqual(
            [(word["id"], word["sentenceId"], word["text"]) for word in words],
            [("s0-w0", "s0", "Я"), ("s0-w1", "s0", "иду"), ("s1-w0", "s1", "Домой")],
        )
        self.assertEqual(
            [(word["startSec"], word["endSec"]) for word in words],
            [(0.0, 1.0), (1.0, 4.0), (4.0, 6.0)],
        )

    def test_uses_a_timed_placeholder_when_there_is_no_text(self):
        document = build_sync_document(BOOK_ID, 3.5, [], language="en")

        self.assertEqual(document["language"], "en")
        words = document["sentences"][0]["words"]
        self.assertEqual([word["text"] for word in words], ["Текст", "книги", "недоступен."])
        self.assertEqual(words[0]["startSec"], 0.0)
        self.assertEqual(words[-1]["endSec"], 3.5)
