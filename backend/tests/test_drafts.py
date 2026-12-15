from base64 import b64encode
from io import BytesIO
import json
from unittest import TestCase
from unittest.mock import patch

from fastapi import HTTPException

from app.drafts import decode_media, generate_draft


class DraftTests(TestCase):
    def test_attachment_type_uses_file_signature(self):
        photo = b"\x89PNG\r\n\x1a\nexample"
        data = b64encode(photo).decode()
        self.assertEqual(decode_media("image/png", data), photo)
        with self.assertRaises(HTTPException) as raised:
            decode_media("audio/wav", data)
        self.assertEqual(raised.exception.status_code, 422)

    @patch.dict("os.environ", {"GEMINI_API_KEY": "test", "GEMINI_MODEL": "gemini-test"})
    @patch("app.drafts.urlopen")
    def test_media_is_forwarded_and_response_is_parsed(self, urlopen):
        answer = {"title": "Walkthrough", "draft": "The latch sticks.", "issue": "Sticking latch", "transcript": ""}
        urlopen.return_value = BytesIO(json.dumps({"candidates": [{"finishReason": "STOP", "content": {
            "parts": [{"text": json.dumps(answer)}],
        }}]}).encode())
        draft = generate_draft("Check the latch", "", "image/png", "example")
        payload = json.loads(urlopen.call_args.args[0].data)
        self.assertEqual(payload["contents"][0]["parts"][1]["inlineData"]["mimeType"], "image/png")
        self.assertEqual(draft.issue, "Sticking latch")
        urlopen.side_effect = TimeoutError()
        with self.assertRaises(HTTPException) as raised:
            generate_draft("Check the latch", "", "image/png", "example")
        self.assertEqual(raised.exception.status_code, 502)
