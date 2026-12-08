import csv
import io
from datetime import datetime, timezone
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, UUID4
from pymongo import ReturnDocument

from app.database import database
from app.dependencies import require_admin, require_student, require_volunteer
from app.models import EventModel, RegistrationModel, UserModel

router = APIRouter(tags=["events"])


class EventCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str
    date: datetime
    venue: str = Field(min_length=1, max_length=200)
    capacity: int = Field(gt=0)


class EventResponse(BaseModel):
    id: str
    title: str
    description: str
    date: datetime
    venue: str
    capacity: int
    created_by: str
    registration_count: int = 0
    checked_in_count: int = 0


class TicketVerificationRequest(BaseModel):
    ticket_id: UUID4


def event_response(event: dict, registration_count: int = 0) -> EventResponse:
    return EventResponse(
        id=event["_id"],
        title=event["title"],
        description=event["description"],
        date=event["date"],
        venue=event["venue"],
        capacity=event["capacity"],
        created_by=event["created_by"],
        registration_count=registration_count,
        checked_in_count=event.get("checked_in_count", 0),
    )


@router.post("/api/events", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
async def create_event(
    payload: EventCreate,
    admin: Annotated[UserModel, Depends(require_admin)],
) -> EventResponse:
    event = EventModel(**payload.model_dump(), created_by=admin.id)
    event_doc = event.model_dump(by_alias=True)
    event_doc["_id"] = str(uuid4())
    event_doc["registration_count"] = 0
    await database.events.insert_one(event_doc)
    return event_response(event_doc)


@router.get("/api/events", response_model=list[EventResponse])
async def list_upcoming_events() -> list[EventResponse]:
    now = datetime.now(timezone.utc)
    pipeline = [
        {"$match": {"date": {"$gte": now}}},
        {
            "$lookup": {
                "from": "registrations",
                "let": {"event_id": "$_id"},
                "pipeline": [
                    {"$match": {"$expr": {"$eq": ["$event_id", "$$event_id"]}}},
                    {"$count": "count"},
                ],
                "as": "registration_stats",
            }
        },
        {
            "$lookup": {
                "from": "registrations",
                "let": {"event_id": "$_id"},
                "pipeline": [
                    {
                        "$match": {
                            "$expr": {
                                "$and": [
                                    {"$eq": ["$event_id", "$$event_id"]},
                                    {"$eq": ["$checked_in", True]},
                                ]
                            }
                        }
                    },
                    {"$count": "count"},
                ],
                "as": "checkin_stats",
            }
        },
        {
            "$addFields": {
                "registration_count": {
                    "$ifNull": [{"$arrayElemAt": ["$registration_stats.count", 0]}, 0]
                },
                "checked_in_count": {
                    "$ifNull": [{"$arrayElemAt": ["$checkin_stats.count", 0]}, 0]
                },
            }
        },
        {"$project": {"registration_stats": 0, "checkin_stats": 0}},
        {"$sort": {"date": 1}},
    ]
    events = await database.events.aggregate(pipeline).to_list(length=None)
    return [event_response(event, event["registration_count"]) for event in events]


@router.post("/api/events/{event_id}/register", status_code=status.HTTP_201_CREATED)
async def register_for_event(
    event_id: str,
    student: Annotated[UserModel, Depends(require_student)],
) -> dict[str, str]:
    event = await database.events.find_one({"_id": event_id})
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    existing = await database.registrations.find_one(
        {"event_id": event_id, "user_id": student.id}, {"_id": 1}
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Already registered for this event")

    reserved = await database.events.find_one_and_update(
        {"_id": event_id, "registration_count": {"$lt": event["capacity"]}},
        {"$inc": {"registration_count": 1}},
        return_document=ReturnDocument.AFTER,
    )
    if reserved is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Event capacity has been reached")

    registration = RegistrationModel(event_id=event_id, user_id=student.id)
    registration_doc = registration.model_dump(mode="json", by_alias=True)
    try:
        await database.registrations.insert_one(registration_doc)
    except Exception:
        await database.events.update_one({"_id": event_id}, {"$inc": {"registration_count": -1}})
        if await database.registrations.find_one({"event_id": event_id, "user_id": student.id}):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Already registered for this event")
        raise

    return {"ticket_id": str(registration.ticket_id), "event_id": event_id}


@router.get("/api/my-tickets")
async def my_tickets(
    student: Annotated[UserModel, Depends(require_student)],
) -> list[dict]:
    pipeline = [
        {"$match": {"user_id": student.id}},
        {
            "$lookup": {
                "from": "events",
                "localField": "event_id",
                "foreignField": "_id",
                "as": "event",
            }
        },
        {"$unwind": "$event"},
        {"$sort": {"event.date": 1}},
        {
            "$project": {
                "_id": 0,
                "ticket_id": 1,
                "checked_in": 1,
                "checked_in_at": 1,
                "event": {
                    "id": "$event._id",
                    "title": "$event.title",
                    "description": "$event.description",
                    "date": "$event.date",
                    "venue": "$event.venue",
                },
            }
        },
    ]
    return await database.registrations.aggregate(pipeline).to_list(length=None)


@router.post("/api/verify-ticket")
async def verify_ticket(
    payload: TicketVerificationRequest,
    verifier: Annotated[UserModel, Depends(require_volunteer)],
) -> dict[str, str | datetime]:
    del verifier
    ticket_id = str(payload.ticket_id)
    checked_in_at = datetime.now(timezone.utc)
    registration = await database.registrations.find_one_and_update(
        {"ticket_id": ticket_id, "checked_in": False},
        {"$set": {"checked_in": True, "checked_in_at": checked_in_at}},
        return_document=ReturnDocument.AFTER,
    )
    if registration is None:
        registration = await database.registrations.find_one({"ticket_id": ticket_id})
        if registration is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"message": "Ticket already checked in", "checked_in_at": registration["checked_in_at"]},
        )

    student = await database.users.find_one({"_id": registration["user_id"]})
    event = await database.events.find_one({"_id": registration["event_id"]})
    return {
        "message": "Ticket verified",
        "student_name": student["name"] if student else "Unknown student",
        "event_title": event["title"] if event else "Unknown event",
        "checked_in_at": registration["checked_in_at"],
    }


@router.get("/api/events/{event_id}/attendance/export")
async def export_attendance(
    event_id: str,
    admin: Annotated[UserModel, Depends(require_admin)],
) -> StreamingResponse:
    del admin
    event = await database.events.find_one({"_id": event_id})
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    registrations = await database.registrations.find({"event_id": event_id}).to_list(length=None)
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(["student_name", "student_email", "ticket_id", "checked_in", "checked_in_at"])
    for registration in registrations:
        student = await database.users.find_one({"_id": registration["user_id"]})
        writer.writerow(
            [
                student["name"] if student else "Unknown student",
                student["email"] if student else "",
                registration["ticket_id"],
                registration["checked_in"],
                registration["checked_in_at"].isoformat() if registration.get("checked_in_at") else "",
            ]
        )
    output.seek(0)
    filename = f"attendance-{event_id}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
