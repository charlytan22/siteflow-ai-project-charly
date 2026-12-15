import json
import os
from hashlib import sha256
from typing import Annotated, Literal
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from uuid import UUID

from fastapi import Depends, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field, TypeAdapter

from .drafts import MEDIA, MAX_BYTES, Draft, decode_media, generate_draft


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"


app = FastAPI(title="SiteFlow AI API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")],
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)
bearer = HTTPBearer(auto_error=False)


class Project(BaseModel):
    id: UUID
    name: str


class Task(BaseModel):
    id: UUID
    title: str
    status: Literal["open", "done"]
    assignee_id: UUID | None


class Asset(BaseModel):
    id: UUID
    kind: Literal["photo", "audio"]
    storage_path: str


class Issue(BaseModel):
    id: UUID
    title: str
    description: str
    tasks: list[Task]


class Report(BaseModel):
    id: UUID
    title: str
    status: Literal["draft", "approved", "rejected"]
    source_text: str | None
    draft_body: str | None
    suggested_issue: str | None
    draft_provider: str | None
    assets: list[Asset]
    issues: list[Issue]


class ProjectWorkspace(Project):
    reports: list[Report]


class NewReport(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    id: UUID
    title: str = Field(min_length=1, max_length=120)
    note: str = Field(default="", max_length=6000)
    use_ai: bool = False
    mime: str | None = Field(default=None, max_length=50)
    media: str | None = Field(default=None, max_length=4 * ((MAX_BYTES + 2) // 3))


class Review(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=120)
    draft: str = Field(min_length=1, max_length=6000)
    issue: str = Field(default="", max_length=120)
    task: str = Field(default="", max_length=160)
    assignee_id: UUID | None = None
    decision: Literal["draft", "approved", "rejected"]


class Person(BaseModel):
    id: UUID
    display_name: str


@app.get("/health", tags=["system"])
def health() -> HealthResponse:
    return HealthResponse()


@app.get("/projects", tags=["projects"])
def list_projects(
    response: Response,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> list[Project]:
    return read_projects(response, credentials, {"select": "id,name", "order": "name.asc"}, Project)


@app.get("/projects/{project_id}", tags=["projects"])
def get_project(
    project_id: UUID,
    response: Response,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> ProjectWorkspace:
    rows = read_projects(response, credentials, {
        "id": f"eq.{project_id}",
        "select": ("id,name,reports(id,title,status,source_text,draft_body,suggested_issue,draft_provider,"
                   "assets(id,kind,storage_path),issues(id,title,description,tasks(id,title,status,assignee_id)))"),
        "reports.order": "created_at.desc,id.asc",
    }, ProjectWorkspace)
    if not rows:
        raise HTTPException(404, "Project not found")
    return rows[0]


Session = Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]


@app.get("/projects/{project_id}/people", tags=["projects"])
def project_people(project_id: UUID, credentials: Session) -> list[Person]:
    return rpc(credentials, "project_people", {"p_project": str(project_id)})


@app.post("/projects/{project_id}/reports", tags=["reports"])
def create_report(project_id: UUID, body: NewReport, response: Response, credentials: Session) -> dict[str, UUID]:
    workspace = get_project(project_id, response, credentials)
    if any(report.id == body.id for report in workspace.reports):
        return {"id": body.id}
    if (body.mime is None) != (body.media is None) or not (body.note or body.media):
        raise HTTPException(422, "Add a field note or attach a file.")
    if not body.use_ai and not body.note:
        raise HTTPException(422, "Add a field note for a manual draft.")

    media = decode_media(body.mime, body.media) if body.mime and body.media else None
    draft = generate_draft(body.title, body.note, body.mime, body.media) if body.use_ai else Draft(
        title=body.title, draft=body.note, issue="", transcript="",
    )
    data = {
        "title": draft.title, "source": "\n\n".join(filter(None, [body.note, draft.transcript]))[:6000] or None,
        "draft": draft.draft, "issue": draft.issue or None, "provider": "gemini" if body.use_ai else "manual",
    }
    if media and body.mime:
        user = supabase_json(credentials, "/auth/v1/user")
        kind, extension = MEDIA[body.mime]
        path = f"{project_id}/{UUID(user['id'])}/{body.id}-{sha256(media).hexdigest()}.{extension}"
        supabase_json(credentials, f"/storage/v1/object/siteflow-evidence/{path}", media, body.mime, accept_conflict=True)
        data.update(media_kind=kind, media_path=path)
    return {"id": rpc(credentials, "save_report", {"p_project": str(project_id), "p_report": str(body.id), "p_data": data})}


@app.post("/projects/{project_id}/reports/{report_id}/review", tags=["reports"])
def review_report(project_id: UUID, report_id: UUID, body: Review, credentials: Session) -> dict[str, str]:
    status = rpc(credentials, "review_report", {
        "p_project": str(project_id), "p_report": str(report_id), "p_data": body.model_dump(mode="json"),
    })
    return {"status": status}


@app.post("/projects/{project_id}/tasks/{task_id}/complete", tags=["tasks"], status_code=204)
def complete_task(project_id: UUID, task_id: UUID, credentials: Session) -> None:
    rpc(credentials, "complete_task", {"p_project": str(project_id), "p_task": str(task_id)})


def read_projects[Row: Project](
    response: Response,
    credentials: HTTPAuthorizationCredentials | None,
    params: dict[str, str],
    model: type[Row],
) -> list[Row]:
    result = supabase_json(credentials, f"/rest/v1/projects?{urlencode(params)}")
    try:
        projects = TypeAdapter(list[model]).validate_python(result)
    except ValueError as error:
        raise HTTPException(502, "Could not load projects") from error
    response.headers["Cache-Control"] = "private, no-store"
    return projects


def rpc(credentials: HTTPAuthorizationCredentials | None, function: str, params: dict):
    return supabase_json(credentials, f"/rest/v1/rpc/{function}", json.dumps(params).encode())


def supabase_json(
    credentials: HTTPAuthorizationCredentials | None,
    path: str,
    data: bytes | None = None,
    content_type: str = "application/json",
    *,
    accept_conflict: bool = False,
):
    if credentials is None:
        raise HTTPException(401, "Sign in to view projects", headers={"WWW-Authenticate": "Bearer"})

    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY")
    if not url or not key:
        raise HTTPException(503, "Supabase configuration is missing")

    request = Request(
        f"{url.rstrip('/')}{path}",
        data=data,
        headers={"apikey": key, "Authorization": f"Bearer {credentials.credentials}", "Content-Type": content_type},
    )
    try:
        with urlopen(request, timeout=10) as upstream:
            content = upstream.read()
            return json.loads(content) if content else None
    except HTTPError as error:
        if error.code == 401:
            raise HTTPException(401, "Session expired. Sign in again.", headers={"WWW-Authenticate": "Bearer"}) from error
        if error.code == 409 and accept_conflict:
            return None
        if error.code in (404, 409, 422) and path.startswith("/rest/v1/rpc/"):
            detail = {404: "This item isn't available to your account.", 409: "This item has already been reviewed.",
                      422: "Check the report, task, and assignee fields."}[error.code]
            raise HTTPException(error.code, detail) from error
        raise HTTPException(502, "Could not save or load project data.") from error
    except (URLError, TimeoutError, ValueError, TypeError) as error:
        raise HTTPException(502, "Could not save or load project data.") from error
