import logging
from collections.abc import AsyncIterator

from google import genai
from google.genai import types

from app.core.config import settings


logger = logging.getLogger(__name__)


class LLMError(Exception):
    """Gemini could not produce an answer. The message is safe to show users."""


class GeminiService:

    def __init__(self):

        # Initialize Gemini client. Retries are bounded so an overloaded
        # model fails with a clear error instead of hanging for minutes.
        self.client = genai.Client(
            api_key=settings.GEMINI_API_KEY,
            http_options=types.HttpOptions(
                timeout=120_000,
                retry_options=types.HttpRetryOptions(
                    attempts=3,
                    initial_delay=1.0,
                    max_delay=8.0
                )
            )
        ).aio

        # Select the Gemini model
        self.model = settings.GEMINI_MODEL

    @staticmethod
    def _config(system_instruction: str | None):

        if system_instruction is None:
            return None

        return types.GenerateContentConfig(
            system_instruction=system_instruction
        )

    @staticmethod
    def _to_llm_error(error: Exception) -> LLMError:

        logger.warning(
            "Gemini request failed: %s: %s",
            type(error).__name__,
            error
        )

        code = getattr(error, "code", None)

        if code == 429:
            return LLMError(
                "The AI model's usage limit has been reached. "
                "Please try again later."
            )

        if code in (500, 503, 504):
            return LLMError(
                "The AI model is overloaded right now. "
                "Please try again in a moment."
            )

        return LLMError(
            "The AI model could not generate an answer. Please try again."
        )

    async def generate_response(
        self,
        prompt: str,
        system_instruction: str | None = None
    ) -> str:

        # Send prompt to Gemini
        try:
            response = await self.client.models.generate_content(
                model=self.model,
                contents=prompt,
                config=self._config(system_instruction)
            )
        except Exception as error:
            raise self._to_llm_error(error) from error

        # Return generated text
        if not response.text:
            raise LLMError("The AI model returned an empty answer. Please try again.")

        return response.text

    async def stream_response(
        self,
        prompt: str,
        system_instruction: str | None = None
    ) -> AsyncIterator[str]:

        received_text = False

        try:
            stream = await self.client.models.generate_content_stream(
                model=self.model,
                contents=prompt,
                config=self._config(system_instruction)
            )

            async for chunk in stream:
                if chunk.text:
                    received_text = True
                    yield chunk.text

        except Exception as error:
            raise self._to_llm_error(error) from error

        if not received_text:
            raise LLMError("The AI model returned an empty answer. Please try again.")

    async def close(self):

        # Close the asynchronous client
        await self.client.aclose()


# Create a reusable service instance
llm_service = GeminiService()
