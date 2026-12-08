"""Create demo accounts and upcoming events. Run from the backend directory."""

import asyncio
import os
from datetime import datetime, timedelta, timezone

from app.database import client, database
from app.models import EventModel, UserModel
from app.security import hash_password


async def seed() -> None:
    admin_email = os.environ["ADMIN_SEED_EMAIL"].strip().lower()
    admin_password = os.environ["ADMIN_SEED_PASSWORD"]
    volunteer_email = os.environ["VOLUNTEER_SEED_EMAIL"].strip().lower()
    volunteer_password = os.environ["VOLUNTEER_SEED_PASSWORD"]

    await database.users.create_index("email", unique=True)
    admin = UserModel(
        name="Campus Administrator",
        email=admin_email,
        password_hash=hash_password(admin_password),
        role="admin",
    )
    volunteer = UserModel(
        name="Demo Volunteer",
        email=volunteer_email,
        password_hash=hash_password(volunteer_password),
        role="volunteer",
    )
    await database.users.update_one(
        {"email": admin.email},
        {"$setOnInsert": admin.model_dump(by_alias=True)},
        upsert=True,
    )
    await database.users.update_one(
        {"email": volunteer.email},
        {"$setOnInsert": volunteer.model_dump(by_alias=True)},
        upsert=True,
    )

    saved_admin = await database.users.find_one({"email": admin.email})
    assert saved_admin is not None
    created_by = saved_admin["_id"]
    now = datetime.now(timezone.utc)
    demo_events = [
        (
            "demo-event-welcome-fair",
            EventModel(
                title="Welcome Week Courtyard Fair",
                description="Meet student clubs, enjoy local food, and find your campus community.",
                date=now + timedelta(days=7),
                venue="Central Courtyard",
                capacity=250,
                created_by=created_by,
            ),
        ),
        (
            "demo-event-open-mic",
            EventModel(
                title="Open Mic Under the Stars",
                description="An evening of student music, poetry, and performances.",
                date=now + timedelta(days=14),
                venue="Arts Quad Amphitheater",
                capacity=120,
                created_by=created_by,
            ),
        ),
    ]

    for event_id, event in demo_events:
        event_data = event.model_dump(by_alias=True)
        event_data["registration_count"] = 0
        await database.events.update_one(
            {"_id": event_id},
            {"$setOnInsert": event_data},
            upsert=True,
        )

    print("Seed complete.")
    print(f"Admin: {admin_email}")
    print(f"Volunteer: {volunteer_email}")
    print("Sample events are available for registration.")


async def main() -> None:
    try:
        await client.admin.command("ping")
        await seed()
    finally:
        client.close()


if __name__ == "__main__":
    asyncio.run(main())
