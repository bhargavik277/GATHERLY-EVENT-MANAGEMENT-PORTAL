"""Shared domain exceptions raised by service modules and mapped in routes."""


class ServiceError(Exception):
    """Base domain error raised by service layer operations."""


class NotFoundError(ServiceError):
    """Raised when a requested resource does not exist or is not visible."""


class ForbiddenError(ServiceError):
    """Raised when an authenticated user lacks permission for an operation."""


class ConflictError(ServiceError):
    """Raised when an operation conflicts with existing state or constraints."""


class DomainValidationError(ServiceError):
    """Raised when business rules reject otherwise syntactically valid input."""
