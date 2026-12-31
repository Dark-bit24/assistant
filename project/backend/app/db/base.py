"""Import all models here so Alembic and create_all can discover them."""
from app.db.base_class import Base, GUID, TimestampMixin  # noqa: F401
from app.models.user import NotificationPreference, User, UserDataSnapshot  # noqa: F401
