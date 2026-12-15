import asyncio

from app.services.llm_service import llm_service


async def main():
    try:
        print("Connecting to Gemini...")

        response = await llm_service.generate_response(
            "Explain what a Large Language Model is in simple words."
        )

        print("\nGemini Response:\n")
        print(response)

    except Exception as e:
        print(f"Gemini Error: {e}")

    finally:
        await llm_service.close()


if __name__ == "__main__":
    asyncio.run(main())
