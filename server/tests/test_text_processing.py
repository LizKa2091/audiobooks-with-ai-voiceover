import unittest
from unittest.mock import Mock, patch

from app.services.nlp_tokenizer import tokenize_for_sync
from app.services.pdf_extractor import extract_text_from_pdf
from app.services.text_cleanup import clean_extracted_text, split_sentences


class TextProcessingTests(unittest.TestCase):
    def test_cleans_page_numbers_line_endings_and_broken_words(self):
        source = "  Глава  1\r\nстра-\r\nница\r\n\r\n42\r\n\r\nСледующий\tабзац. "

        self.assertEqual(
            clean_extracted_text(source),
            "Глава 1\nстраница\n\nСледующий абзац.",
        )

    def test_splits_sentences_and_keeps_their_punctuation(self):
        self.assertEqual(
            split_sentences(" Первый?\nВторой!  Третий… Последний "),
            ["Первый?", "Второй!", "Третий…", "Последний"],
        )
        self.assertEqual(split_sentences(" \n\t "), [])

    @patch("app.services.nlp_tokenizer._get_spacy_nlp", return_value=None)
    def test_tokenizes_without_a_downloaded_language_model(self, _nlp):
        self.assertEqual(
            tokenize_for_sync("Открываем книгу. Начинаем слушать!"),
            [
                {"text": "Открываем книгу.", "words": ["Открываем", "книгу."]},
                {"text": "Начинаем слушать!", "words": ["Начинаем", "слушать!"]},
            ],
        )

    @patch("app.services.pdf_extractor.ocr_pdf_with_tesseract")
    @patch("app.services.pdf_extractor.PdfReader")
    def test_reads_pdf_text_without_calling_ocr(self, reader, ocr):
        reader.return_value.pages = [Mock(), Mock()]
        reader.return_value.pages[0].extract_text.return_value = "Первая страница"
        reader.return_value.pages[1].extract_text.return_value = "Вторая страница"

        self.assertEqual(
            extract_text_from_pdf(b"pdf content"),
            "Первая страница\nВторая страница",
        )
        ocr.assert_not_called()

    @patch("app.services.pdf_extractor.ocr_pdf_with_tesseract", return_value="Текст скана")
    @patch("app.services.pdf_extractor.PdfReader")
    def test_falls_back_to_ocr_for_a_scan(self, reader, ocr):
        page = Mock()
        page.extract_text.return_value = " "
        reader.return_value.pages = [page]

        self.assertEqual(extract_text_from_pdf(b"scanned pdf"), "Текст скана")
        ocr.assert_called_once_with(b"scanned pdf")
