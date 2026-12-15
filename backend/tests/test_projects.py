from io import BytesIO
from unittest import TestCase
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlparse
from uuid import UUID

from fastapi import HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials

from app.main import get_project, list_projects


class ProjectAccessTests(TestCase):
    def test_request_without_session_is_rejected(self):
        with self.assertRaises(HTTPException) as raised:
            list_projects(Response(), None)
        self.assertEqual(raised.exception.status_code, 401)

    @patch.dict("os.environ", {"SUPABASE_URL": "https://example.test", "SUPABASE_PUBLISHABLE_KEY": "publishable"})
    @patch("app.main.urlopen")
    def test_workspace_returns_not_found_when_project_is_hidden(self, urlopen):
        urlopen.return_value = BytesIO(b'[]')
        project_id = UUID("00000000-0000-4000-8000-000000000002")
        credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="user-token")
        with self.assertRaises(HTTPException) as raised:
            get_project(project_id, Response(), credentials)
        self.assertEqual(raised.exception.status_code, 404)
        request = urlopen.call_args.args[0]
        query = parse_qs(urlparse(request.full_url).query)
        self.assertEqual(query["id"], [f"eq.{project_id}"])
        self.assertEqual(request.get_header("Authorization"), "Bearer user-token")

    @patch.dict("os.environ", {"SUPABASE_URL": "https://example.test", "SUPABASE_PUBLISHABLE_KEY": "publishable"})
    @patch("app.main.urlopen")
    def test_project_query_uses_the_users_token(self, urlopen):
        urlopen.return_value = BytesIO(b'[{"id":"00000000-0000-4000-8000-000000000002","name":"Demo"}]')
        response = Response()
        projects = list_projects(response, HTTPAuthorizationCredentials(scheme="Bearer", credentials="user-token"))

        request = urlopen.call_args.args[0]
        self.assertEqual(request.get_header("Authorization"), "Bearer user-token")
        self.assertEqual(request.get_header("Apikey"), "publishable")
        self.assertEqual(response.headers["Cache-Control"], "private, no-store")
        self.assertEqual([project.name for project in projects], ["Demo"])

        urlopen.side_effect = HTTPError(request.full_url, 401, "Invalid token", {}, None)
        with self.assertRaises(HTTPException) as raised:
            list_projects(Response(), HTTPAuthorizationCredentials(scheme="Bearer", credentials="invalid"))
        self.assertEqual(raised.exception.status_code, 401)
