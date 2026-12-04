
evaluation_data = [

    # ================= ENGLISH (10) =================

    {"text": "I feel wonderful and happy today.", "expected": ["joy"], "language": "English"},
    {"text": "I am excited to meet my family.", "expected": ["joy", "excitement"], "language": "English"},

    {"text": "I miss my family and feel lonely.", "expected": ["sadness", "grief"], "language": "English"},
    {"text": "I feel like crying today.", "expected": ["sadness", "grief"], "language": "English"},

    {"text": "I am very angry with everyone.", "expected": ["anger", "annoyance"], "language": "English"},
    {"text": "Please stop disturbing me. I am irritated.", "expected": ["anger", "annoyance"], "language": "English"},

    {"text": "I am frightened to stay alone.", "expected": ["fear", "nervousness"], "language": "English"},
    {"text": "I am worried that something bad will happen.", "expected": ["fear", "nervousness"], "language": "English"},

    {"text": "I cannot understand what is happening.", "expected": ["confusion"], "language": "English"},
    {"text": "I do not remember what I was doing.", "expected": ["confusion"], "language": "English"},


    # ================= HINDI (10) =================

    {"text": "आज मेरा मन बहुत खुश है।", "expected": ["joy"], "language": "Hindi"},
    {"text": "आज परिवार से मिलकर बहुत अच्छा लगा।", "expected": ["joy", "excitement"], "language": "Hindi"},

    {"text": "मुझे अपने परिवार की बहुत याद आती है।", "expected": ["sadness", "grief"], "language": "Hindi"},
    {"text": "आज मेरा मन बहुत उदास है।", "expected": ["sadness", "grief"], "language": "Hindi"},

    {"text": "मुझे तुम पर बहुत गुस्सा आ रहा है।", "expected": ["anger", "annoyance"], "language": "Hindi"},
    {"text": "कृपया मुझे परेशान मत करो।", "expected": ["anger", "annoyance"], "language": "Hindi"},

    {"text": "मुझे अकेले रहने में बहुत डर लगता है।", "expected": ["fear", "nervousness"], "language": "Hindi"},
    {"text": "मुझे चिंता हो रही है कि कुछ बुरा न हो जाए।", "expected": ["fear", "nervousness"], "language": "Hindi"},

    {"text": "मुझे समझ नहीं आ रहा कि क्या हो रहा है।", "expected": ["confusion"], "language": "Hindi"},
    {"text": "मुझे याद नहीं कि मैं क्या कर रही थी।", "expected": ["confusion"], "language": "Hindi"},


    # ================= HINGLISH (20) =================

    {"text": "Aaj mera mood bahut achha hai.", "expected": ["joy"], "language": "Hinglish"},
    {"text": "Main aaj bahut happy feel kar rahi hoon.", "expected": ["joy"], "language": "Hinglish"},
    {"text": "Family se milkar mujhe bahut khushi hui.", "expected": ["joy", "excitement"], "language": "Hinglish"},
    {"text": "Aaj main bahut excited hoon.", "expected": ["joy", "excitement"], "language": "Hinglish"},

    {"text": "Mujhe apne ghar ki bahut yaad aa rahi hai.", "expected": ["sadness", "grief"], "language": "Hinglish"},
    {"text": "Main bahut lonely feel kar rahi hoon.", "expected": ["sadness", "grief"], "language": "Hinglish"},
    {"text": "Aaj mera mann udaas hai.", "expected": ["sadness", "grief"], "language": "Hinglish"},

    {"text": "Mujhe tum par bahut gussa aa raha hai.", "expected": ["anger", "annoyance"], "language": "Hinglish"},
    {"text": "Please mujhe disturb mat karo, main irritate ho rahi hoon.", "expected": ["anger", "annoyance"], "language": "Hinglish"},
    {"text": "Main sabse bahut naraz hoon.", "expected": ["anger", "annoyance"], "language": "Hinglish"},

    {"text": "Mujhe akele rehne se bahut dar lagta hai.", "expected": ["fear", "nervousness"], "language": "Hinglish"},
    {"text": "Mujhe tension ho rahi hai ki kuch galat na ho jaye.", "expected": ["fear", "nervousness"], "language": "Hinglish"},
    {"text": "I am scared, please mere paas raho.", "expected": ["fear", "nervousness"], "language": "Hinglish"},

    {"text": "Mujhe samajh nahi aa raha kya ho raha hai.", "expected": ["confusion"], "language": "Hinglish"},
    {"text": "Mujhe yaad nahi aa raha maine keys kahan rakhi hain.", "expected": ["confusion"], "language": "Hinglish"},
    {"text": "Main bhool gayi ki mujhe kya karna tha.", "expected": ["confusion"], "language": "Hinglish"},

    {"text": "Maine breakfast kiya aur phir TV dekha.", "expected": ["neutral"], "language": "Hinglish"},
    {"text": "Main abhi apne room mein baithi hoon.", "expected": ["neutral"], "language": "Hinglish"}
]
