
from model import predict_emotion
from evaluation_data import evaluation_data

correct = 0
total = len(evaluation_data)

language_results = {}

for item in evaluation_data:
    text = item["text"]
    expected = item["expected"]
    language = item["language"]

    result = predict_emotion(text)
    predicted = result["predicted_emotion"].lower()

    is_correct = predicted in [
        label.lower() for label in expected
    ]

    if is_correct:
        correct += 1

    if language not in language_results:
        language_results[language] = {
            "correct": 0,
            "total": 0
        }

    language_results[language]["total"] += 1

    if is_correct:
        language_results[language]["correct"] += 1

    print("\n" + "=" * 55)
    print("Text:", text)
    print("Language:", language)
    print("Expected:", expected)
    print("Predicted:", predicted)
    print("Confidence:", result["confidence"])
    print("Result:", "CORRECT" if is_correct else "INCORRECT")


print("\n========== OVERALL RESULTS ==========")
print(f"Correct: {correct}/{total}")
print(f"Accuracy: {(correct / total) * 100:.2f}%")


print("\n========== LANGUAGE-WISE RESULTS ==========")

for language, result in language_results.items():

    accuracy = (
        result["correct"] / result["total"]
    ) * 100

    print(
        f"{language}: {result['correct']}/"
        f"{result['total']} ({accuracy:.2f}%)"
    )
