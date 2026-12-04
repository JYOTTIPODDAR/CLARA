
from model import predict_emotion
from evaluation_data import evaluation_data

from sklearn.metrics import (
    accuracy_score,
    precision_recall_fscore_support,
    classification_report,
    confusion_matrix
)

import pandas as pd


y_true = []
y_pred = []

language_results = {}

for item in evaluation_data:

    text = item["text"]
    expected = item["expected"]
    language = item["language"]

    result = predict_emotion(text)

    predicted = result["predicted_emotion"].lower()

    # First expected label is treated as primary ground truth
    actual = expected[0].lower()

    y_true.append(actual)
    y_pred.append(predicted)

    if language not in language_results:
        language_results[language] = {
            "actual": [],
            "predicted": []
        }

    language_results[language]["actual"].append(actual)
    language_results[language]["predicted"].append(predicted)


# Overall metrics
print("\n========== OVERALL METRICS ==========")

print("Accuracy:", round(accuracy_score(y_true, y_pred), 4))

precision, recall, f1, _ = precision_recall_fscore_support(
    y_true,
    y_pred,
    average="macro",
    zero_division=0
)

print("Macro Precision:", round(precision, 4))
print("Macro Recall:", round(recall, 4))
print("Macro F1-score:", round(f1, 4))


# Detailed classification report
print("\n========== CLASSIFICATION REPORT ==========")

print(
    classification_report(
        y_true,
        y_pred,
        zero_division=0
    )
)


# Confusion matrix
labels = sorted(set(y_true) | set(y_pred))

matrix = confusion_matrix(
    y_true,
    y_pred,
    labels=labels
)

print("\n========== CONFUSION MATRIX ==========")

df = pd.DataFrame(
    matrix,
    index=labels,
    columns=labels
)

print(df)


# Language-wise metrics
print("\n========== LANGUAGE-WISE METRICS ==========")

for language, values in language_results.items():

    p, r, f, _ = precision_recall_fscore_support(
        values["actual"],
        values["predicted"],
        average="macro",
        zero_division=0
    )

    acc = accuracy_score(
        values["actual"],
        values["predicted"]
    )

    print(f"\n{language}")
    print("Accuracy:", round(acc, 4))
    print("Precision:", round(p, 4))
    print("Recall:", round(r, 4))
    print("F1-score:", round(f, 4))
