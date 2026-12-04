from model import generate_speech

# Hindi test
hindi_path = generate_speech(
    text="नमस्ते, मैं क्लारा हूँ। आप आज कैसे महसूस कर रहे हैं?",
    language="hi",
    output_path="samples/hindi_output.wav"
)

print("Hindi audio:", hindi_path)

# English test
english_path = generate_speech(
    text="Hello, I am Clara. How are you feeling today?",
    language="en",
    output_path="samples/english_output.wav"
)


print("English audio:", english_path)

hinglish_path = generate_speech(
    text="Hello, aaj hum Clara ke saath baat karenge. Aap kaise feel kar rahe hain?",
    language="hi",
    output_path="samples/hinglish_output.wav"
)

print("Hinglish audio:", hinglish_path)