class V2RegistryError(Exception):
    """Base exception for V2.0 model registry errors."""


class ModelNotAvailableError(V2RegistryError):
    """Raised when a requested V2.0 model is not loaded or failed validation."""


class ModelLoadError(V2RegistryError):
    """Raised when a V2.0 model artifact cannot be loaded or validated."""


class MetadataValidationError(V2RegistryError):
    """Raised when V2.0 experiment metadata is missing or malformed."""
