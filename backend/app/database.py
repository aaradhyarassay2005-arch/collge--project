import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
client = AsyncIOMotorClient(MONGO_URI)
database: AsyncIOMotorDatabase = client["college_events"]


@asynccontextmanager
async def lifespan_database():
    """Check MongoDB on startup and close the client on shutdown."""
    await client.admin.command("ping")
    await database.users.create_index("email", unique=True)
    await database.registrations.create_index("ticket_id", unique=True)
    await database.registrations.create_index([("event_id", 1), ("user_id", 1)], unique=True)
    await database.registrations.create_index("event_id")
    try:
        yield
    finally:
        client.close()
