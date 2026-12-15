
from google import genai

from app.core.config import settings


class GeminiService:

    def __init__(self):

        # Initialize Gemini client
        self.client = genai.Client(
            api_key=settings.GEMINI_API_KEY
        ).aio

        # Select the Gemini model
        self.model = settings.GEMINI_MODEL

    async def generate_response(self, prompt: str) -> str:

        # Send prompt to Gemini
        response = await self.client.models.generate_content(
            model=self.model,
            contents=prompt
        )

        # Return generated text
        if response.text is None:
            raise RuntimeError("Gemini response did not contain text")

        return response.text

    async def close(self):

        # Close the asynchronous client
        await self.client.aclose()


# Create a reusable service instance
llm_service = GeminiService()
