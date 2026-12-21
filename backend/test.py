from app.services.embedding_service import embedding_service


def main():
    question = "What is a distributed system?"

    embedding = embedding_service.generate_embeddings([question])[0]

    print("Question:", question)
    print("Embedding dimensions:", len(embedding))
    print("First 10 values:", embedding[:10])

    print("\nFull embedding:")
    print(embedding)


if __name__ == "__main__":
    main()
