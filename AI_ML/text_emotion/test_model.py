
from model import predict_emotion


test_sentences = [
    # English
    "I am feeling very happy today.",
    "I am scared and worried about my future.",

    # Hindi
    "आज मैं बहुत खुश हूँ।",
    "मुझे बहुत डर लग रहा है।",

    # Hinglish
    "Aaj mera mood bahut achha hai.",
    "Mujhe bahut tension ho rahi hai."
]


if __name__ == "__main__":

    for sentence in test_sentences:
        print("\n" + "=" * 60)
        print("Input:", sentence)

        try:
            result = predict_emotion(sentence)

            print("Predicted Emotion:",
                  result["predicted_emotion"])

            print("Confidence:",
                  result["confidence"])

            print("All Emotions:")

            for item in result["all_emotions"]:
                print(
                    item["emotion"],
                    ":", item["confidence"]
                )

        except Exception as error:
            print("Error:", error)
