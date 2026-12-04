from AI_ML.llm_response.model import generate_response


if __name__ == "__main__":

    result = generate_response(
        user_message="Mujhe ghar jana hai, mujhe apni mummy ki yaad aa rahi hai.",
        emotion="sad",
        language="hi"
    )

    print("\nCLARA RESPONSE:")
    print(result["response"])
