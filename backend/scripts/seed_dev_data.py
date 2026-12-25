"""Safe, repeatable development-only demo data seeding workflow for Gatherly.

Run from the backend directory with the virtual environment active and
DATABASE_URL configured to point at gatherly_dev_db.

    cd backend
    .venv\\Scripts\\activate
    python scripts/seed_dev_data.py

This script:
- Validates the DATABASE_URL targets gatherly_dev_db (safe read-only check).
- Creates users, categories, and events idempotently.
- Reuses existing models, constraints, and photo URLs (/images/events/*.jpg).
- Never touches demo_db, test_db, Inkspire, or Stockwise databases.
"""

import os
import sys
from datetime import UTC, datetime, timedelta

# Ensure the project root is on the path so "from app..." imports work.
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from sqlalchemy import select  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.db.session import validate_development_database_url  # noqa: E402
from app.models.enums import EventStatus, UserRole  # noqa: E402
from app.models.event import Event  # noqa: E402
from app.models.event_category import EventCategory  # noqa: E402
from app.models.event_category_link import EventCategoryLink  # noqa: E402
from app.models.event_image import EventImage  # noqa: E402
from app.models.mixins import normalize_slug  # noqa: E402
from app.models.user import User  # noqa: E402

# ---------------------------------------------------------------------------
# Demonstration constants
# ---------------------------------------------------------------------------

DEMO_ADMIN_EMAIL = "admin@gatherly.local"
DEMO_ADMIN_PASSWORD = "DemoAdmin123!"

DEMO_ORGANIZER_1_EMAIL = "organizer1@gatherly.local"
DEMO_ORGANIZER_1_PASSWORD = "DemoOrganizer123!"

DEMO_ORGANIZER_2_EMAIL = "organizer2@gatherly.local"
DEMO_ORGANIZER_2_PASSWORD = "DemoOrganizer123!"

DEMO_ATTENDEE_EMAIL = "attendee@gatherly.local"
DEMO_ATTENDEE_PASSWORD = "DemoAttendee123!"

# Demo category names — these are normalized (lowercase, single words)
CATEGORY_NAMES = [
    "technology",
    "artificial-intelligence",
    "design",
    "business",
    "networking",
    "music",
    "education",
    "community",
]

# Event themes mapped to a photo key from the frontend EVENT_PHOTO_LIBRARY.
# The frontend serves images at /images/events/<key>.jpg under the Vite dev server.
EVENT_THEMES = [
    ("Global Tech Summit 2027", "technology", "business"),
    ("AI & Machine Learning Workshop: Hands-On with LLMs", "artificial-intelligence", "education"),
    ("UI/UX Design Masterclass: From Wireframes to Wow", "design", "education"),
    ("Startup Pitch Night: Founders & Investors", "business", "networking"),
    ("Cloud Native DevOps Conference", "technology", "business"),
    ("Music & Culture Festival: Sounds of the City", "music", "community"),
    ("Data Science Bootcamp: Python for Analytics", "artificial-intelligence", "education"),
    ("Design Thinking for Product Teams", "design", "business"),
    ("Founders Networking Mixer", "networking", "business"),
    ("Community Tech Meetup: Open Source", "community", "technology"),
    ("Cybersecurity Essentials Workshop", "technology", "education"),
    ("Creative Arts & Music Evening", "music", "community"),
    ("Entrepreneurship 101: From Idea to Launch", "business", "education"),
    ("Product Design Sprint Workshop", "design", "technology"),
]

# ---------------------------------------------------------------------------
# Helper: idempotent "get or create" for model objects
# ---------------------------------------------------------------------------


def get_or_create_user(
    db: Session,
    email: str,
    password: str,
    role: UserRole,
    full_name: str,
) -> User:
    """Return existing user by email, or create new with hashed password."""
    user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if user is not None:
        return user
    user = User(
        full_name=full_name,
        email=email,
        password_hash=hash_password(password),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def get_or_create_category(db: Session, name: str, description: str | None = None) -> EventCategory:
    """Return existing category by normalized name, or create new."""
    import re

    _WHITESPACE_RE = re.compile(r"\s+")
    collapsed = _WHITESPACE_RE.sub(" ", name.strip()).lower()
    existing = db.execute(
        select(EventCategory).where(EventCategory.name == collapsed)
    ).scalar_one_or_none()
    if existing is not None:
        return existing
    category = EventCategory(name=collapsed, description=description)
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


def event_image_url(key: str) -> str:
    """Return a local-dev event image URL for the given photo key."""
    return f"http://localhost:5173/images/events/{key}.jpg"


# ---------------------------------------------------------------------------
# Main seed logic
# ---------------------------------------------------------------------------


def run() -> None:
    """Run the development seed script with safety checks and idempotency."""

    # --- Safety check: validate DATABASE_URL targets gatherly_dev_db ---
    db_url = settings.database_url
    try:
        validate_development_database_url(db_url)
    except Exception as exc:
        print(f"❌ DATABASE_URL validation failed: {exc}")
        print("   Ensure .env has DATABASE_URL=postgresql+psycopg://...@localhost:5432/gatherly_dev_db")
        raise SystemExit(1) from None

    # --- App environment check ---
    if settings.app_env.strip().lower() in {"production", "prod"}:
        print("❌ Refusing to seed in production environment. Set APP_ENV=development.")
        raise SystemExit(1) from None

    # --- Create engine and session ---
    from app.db.session import get_engine as _get_engine

    engine = _get_engine()

    with Session(engine) as db:
        print("🔍 Connected to database:", db.bind.url.database)

        # ---- 1. Create / reuse demo users ----
        print("👤 Ensuring demo users...")
        admin = get_or_create_user(
            db,
            DEMO_ADMIN_EMAIL,
            DEMO_ADMIN_PASSWORD,
            UserRole.ADMIN,
            "Demo Administrator",
        )
        print(f"   ADMIN: {admin.id} ({admin.email})")

        organizer1 = get_or_create_user(
            db,
            DEMO_ORGANIZER_1_EMAIL,
            DEMO_ORGANIZER_1_PASSWORD,
            UserRole.ORGANIZER,
            "Demo Organizer One",
        )
        print(f"   ORGANIZER1: {organizer1.id} ({organizer1.email})")

        organizer2 = get_or_create_user(
            db,
            DEMO_ORGANIZER_2_EMAIL,
            DEMO_ORGANIZER_2_PASSWORD,
            UserRole.ORGANIZER,
            "Demo Organizer Two",
        )
        print(f"   ORGANIZER2: {organizer2.id} ({organizer2.email})")

        attendee = get_or_create_user(
            db,
            DEMO_ATTENDEE_EMAIL,
            DEMO_ATTENDEE_PASSWORD,
            UserRole.ATTENDEE,
            "Demo Attendee",
        )
        print(f"   ATTENDEE: {attendee.id} ({attendee.email})")

        # ---- 2. Create / reuse demo categories ----
        print("🏷️ Ensuring demo categories...")
        categories = {}
        for cat_name in CATEGORY_NAMES:
            cat = get_or_create_category(db, cat_name, f"A category for {cat_name} events")
            categories[cat_name] = cat
            print(f"   CATEGORY: {cat.name} (id={cat.id})")

        # ---- 3. Build events data ----
        base_date = datetime(2027, 1, 15, tzinfo=UTC)
        events_data = []
        for i, (theme_title, theme_key, photo_key) in enumerate(EVENT_THEMES):
            start = base_date + timedelta(days=i * 16)
            end = start + timedelta(hours=8)
            deadline = start - timedelta(days=7)
            total_cap = 100 + (i * 15)

            events_data.append(
                {
                    "title": theme_title,
                    "slug": normalize_slug(theme_title),
                    "description": (
                        f"{theme_title}. A gathering for anyone interested in exploring new ideas "
                        "and connecting with fellow attendees."
                    ),
                    "venue": f"Venue {i + 1}",
                    "city": f"City {i + 1}",
                    "start_datetime": start,
                    "end_datetime": end,
                    "registration_deadline": deadline,
                    "total_capacity": total_cap,
                    "theme_key": theme_key,
                    "photo_key": photo_key,
                    "category_names": _derive_categories(theme_key, CATEGORY_NAMES),
                    "organizer": organizer1 if i % 2 == 0 else organizer2,
                }
            )

        # ---- 4. Create events (idempotent by slug) ----
        print("📅 Ensuring demo events...")
        created = 0
        skipped = 0
        for edata in events_data:
            slug = edata["slug"]

            # Idempotent: if an event with this slug already exists, skip.
            existing = db.execute(select(Event).where(Event.slug == slug)).scalar_one_or_none()
            if existing is not None:
                print(f"   SKIP (exists): {slug}")
                skipped += 1
                continue

            # Resolve organizer id from the user object.
            organizer_id = edata["organizer"].id

            # Determine primary category ids (use first category from derived list).
            cat_names = edata["category_names"]
            cat_ids = [categories.get(cn).id for cn in cat_names if cn in categories] if categories else []  # noqa: E501

            # Create event in DRAFT status (the backend lifecycle will publish later).
            event = Event(
                organizer_id=organizer_id,
                title=edata["title"],
                slug=slug,
                description=edata["description"],
                venue=edata["venue"],
                city=edata["city"],
                start_datetime=edata["start_datetime"],
                end_datetime=edata["end_datetime"],
                registration_deadline=edata["registration_deadline"],
                total_capacity=edata["total_capacity"],
                status=EventStatus.DRAFT,
            )
            db.add(event)
            db.flush()

            # ---- Attach category links ----
            for cat_id in cat_ids:
                link = EventCategoryLink(event_id=event.id, category_id=cat_id)
                db.add(link)

            # ---- Attach event image ----
            img_url = event_image_url(edata["photo_key"])
            image = EventImage(
                event_id=event.id,
                image_url=img_url,
                alt_text=edata["title"],
                display_order=0,
            )
            db.add(image)

            db.commit()
            db.refresh(event)
            db.refresh(image)

            # Publish the event so it appears in public discovery.
            try:
                from app.services.event_service import publish_event as _publish_event

                _publish_event(db, event.id, edata["organizer"])
                print(f"   ✨ PUBLISH: {slug}")
            except Exception as exc:
                print(f"   ⚠️ Could not publish {slug}: {exc}")

            created += 1
            print(f"   ✅ CREATE: {slug} (capacity={edata['total_capacity']}, organizer_id={organizer_id})")  # noqa: E501

        print(f"\n📊 Seed complete: {created} events created, {skipped} already existed.")
        print("🔑 Demo credentials (local only):")
        print(f"   admin:            {DEMO_ADMIN_EMAIL} / {DEMO_ADMIN_PASSWORD}")
        print(f"   organizer1:       {DEMO_ORGANIZER_1_EMAIL} / {DEMO_ORGANIZER_1_PASSWORD}")
        print(f"   organizer2:       {DEMO_ORGANIZER_2_EMAIL} / {DEMO_ORGANIZER_2_PASSWORD}")
        print(f"   attendee:         {DEMO_ATTENDEE_EMAIL} / {DEMO_ATTENDEE_PASSWORD}")
        print("\n🌐 Verify via API:")
        print("   GET http://localhost:8000/api/v1/events/   (published events)")
        print("   POST http://localhost:8000/api/v1/auth/login  (any demo user)")


def _derive_categories(theme_key: str, all_category_names: list[str]) -> list[str]:
    """Map a theme key to 1–2 category names suitable for the event."""
    mapping = {
        "technology": ["technology"],
        "artificial-intelligence": ["artificial-intelligence", "education"],
        "design": ["design", "business"],
        "business": ["business", "networking"],
        "networking": ["networking"],
        "music": ["music", "community"],
        "education": ["education"],
        "community": ["community"],
    }
    result = mapping.get(theme_key, ["community"])
    seen = set()
    deduped = []
    for c in result:
        if c not in seen:
            seen.add(c)
            deduped.append(c)
    return deduped


if __name__ == "__main__":
    run()